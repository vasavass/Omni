#define MINIAUDIO_IMPLEMENTATION

#include "AudioCapture.h"

#include <chrono>
#include <cmath>
#include <iostream>
#include <utility>

AudioCapture::AudioCapture(
    std::shared_ptr<WakeWordDetector> detector,
    std::function<void(const std::vector<float>&)> speech_callback,
    std::function<void()> wake_callback
)
    : wake_word_detector(std::move(detector)),
    on_speech_detected(std::move(speech_callback)),
    on_wake_word_detected(std::move(wake_callback)) {

    ring_buffer.resize(RING_BUFFER_SIZE, 0);
    chunk_buffer.resize(CHUNK_SIZE, 0);
}

AudioCapture::~AudioCapture() {
    stop();
}

void AudioCapture::data_callback(
    ma_device* pDevice,
    void* pOutput,
    const void* pInput,
    ma_uint32 frameCount
) {
    (void)pOutput;

    if (pDevice == nullptr || pInput == nullptr) {
        return;
    }

    auto* capture = static_cast<AudioCapture*>(pDevice->pUserData);

    if (capture == nullptr) {
        return;
    }

    const auto* input_samples = static_cast<const int16_t*>(pInput);

    std::size_t local_write_index = capture->write_index.load(std::memory_order_relaxed);

    for (ma_uint32 i = 0; i < frameCount; ++i) {
        const std::size_t buffer_position = local_write_index % RING_BUFFER_SIZE;
        capture->ring_buffer[buffer_position] = input_samples[i];
        ++local_write_index;
    }

    capture->write_index.store(local_write_index, std::memory_order_release);
}

bool AudioCapture::start() {
    if (is_running.load(std::memory_order_acquire)) {
        return true;
    }

    ma_device_config deviceConfig = ma_device_config_init(ma_device_type_capture);

    deviceConfig.capture.format = ma_format_s16;
    deviceConfig.capture.channels = 1;
    deviceConfig.sampleRate = SAMPLE_RATE;
    deviceConfig.dataCallback = data_callback;
    deviceConfig.pUserData = this;

    if (ma_device_init(nullptr, &deviceConfig, &device) != MA_SUCCESS) {
        std::cerr << "[AudioCapture] Failed to initialize capture device." << std::endl;
        return false;
    }

    if (ma_device_start(&device) != MA_SUCCESS) {
        std::cerr << "[AudioCapture] Failed to start capture device." << std::endl;
        ma_device_uninit(&device);
        return false;
    }

    is_running.store(true, std::memory_order_release);
    worker_thread = std::thread(&AudioCapture::worker_loop, this);

    std::cout << "[AudioCapture] Listening..." << std::endl;
    return true;
}

void AudioCapture::stop() {
    if (!is_running.load(std::memory_order_acquire)) {
        return;
    }

    is_running.store(false, std::memory_order_release);

    if (worker_thread.joinable()) {
        worker_thread.join();
    }

    ma_device_uninit(&device);
    std::cout << "[AudioCapture] Stopped." << std::endl;
}

static int64_t steady_now_ms() noexcept {
    return std::chrono::duration_cast<std::chrono::milliseconds>(
        std::chrono::steady_clock::now().time_since_epoch()
    ).count();
}

void AudioCapture::notify_tts_playback_ms(int64_t duration_ms) noexcept {
    if (duration_ms <= 0) {
        return;
    }
    const int64_t target = steady_now_ms() + duration_ms + 650;
    int64_t prev = tts_busy_until_ms.load(std::memory_order_relaxed);
    while (target > prev && !tts_busy_until_ms.compare_exchange_weak(prev, target, std::memory_order_release, std::memory_order_relaxed)) {
    }
}

float calculate_rms(const std::vector<int16_t>& chunk) {
    if (chunk.empty()) {
        return 0.0f;
    }

    double sum = 0.0;
    for (const int16_t sample : chunk) {
        const double sample_value = static_cast<double>(sample);
        sum += sample_value * sample_value;
    }

    const double mean = sum / static_cast<double>(chunk.size());
    return static_cast<float>(std::sqrt(mean));
}

void AudioCapture::worker_loop() {
    std::size_t local_read_index = 0;

    constexpr float IDLE_WAKE_THRESHOLD = 0.42f;        // Отсекает ложные срабатывания на речь из колонок
    constexpr float BARGE_IN_WAKE_THRESHOLD = 0.72f;    // Высокий порог во время речи TTS Джарвиса
    constexpr float RMS_THRESHOLD = 320.0f;             // Комфортный порог обычной речи
    constexpr int INITIAL_SILENCE_LIMIT = 70;           // ~5.6 сек ожидания старта речи после "Hey Jarvis"
    constexpr int SPEECH_PAUSE_LIMIT = 30;              // ~2.4 сек паузы на раздумье внутри фразы
    constexpr int MIN_ACTIVE_SPEECH_FRAMES = 4;         // Минимум 320 мс речи, чтобы не срабатывать на щелчок
    constexpr int MAX_RECORDING_FRAMES = 250;           // До 20 секунд на длинный вопрос!

    bool is_recording = false;
    bool was_tts_busy = false;
    int silence_counter = 0;
    int recording_frames = 0;
    int active_speech_frames = 0;
    int first_speech_frame = -1;
    int64_t last_wake_ms = 0;

    // Pre-reserve 20 seconds of 16 kHz float audio once so recording never triggers reallocations
    std::vector<float> command_buffer;
    command_buffer.reserve(16000 * 20);

    // Reference pre-allocated chunk buffer (zero allocations in the 80ms hot loop)
    std::vector<int16_t>& chunk = chunk_buffer;

    while (is_running.load(std::memory_order_acquire)) {
        const std::size_t current_write_index = write_index.load(std::memory_order_acquire);
        const std::size_t available_samples = current_write_index - local_read_index;

        if (available_samples >= CHUNK_SIZE) {
            for (std::size_t i = 0; i < CHUNK_SIZE; ++i) {
                const std::size_t buffer_position = local_read_index % RING_BUFFER_SIZE;
                chunk[i] = ring_buffer[buffer_position];
                ++local_read_index;
            }

            read_index.store(local_read_index, std::memory_order_release);

            const float rms = calculate_rms(chunk);

            // ==========================================
            // IDLE: слушаем Wake Word ("Hey Jarvis")
            // ==========================================
            if (!is_recording) {
                const int64_t now_ms = steady_now_ms();
                const bool tts_busy = now_ms < tts_busy_until_ms.load(std::memory_order_acquire);

                // Как только TTS договорил — сбрасываем историю эмбеддингов, чтобы эхо колонок не дало ложный триггер
                if (was_tts_busy && !tts_busy && wake_word_detector != nullptr) {
                    wake_word_detector->reset();
                }
                was_tts_busy = tts_busy;

                const float effective_threshold = tts_busy ? BARGE_IN_WAKE_THRESHOLD : IDLE_WAKE_THRESHOLD;
                const float wake_prob = (wake_word_detector != nullptr)
                    ? wake_word_detector->process_probability(chunk)
                    : 0.0f;

                if (wake_prob >= effective_threshold && (now_ms - last_wake_ms) >= 1200) {
                    last_wake_ms = now_ms;
                    tts_busy_until_ms.store(0, std::memory_order_release);
                    wake_word_detector->reset();

                    std::cout << "\n[OMNI] Wake Word Detected (score=" << wake_prob << ")! Listening..." << std::endl;

                    // 1. Асинхронно глушим динамики в Java и даём короткий HUD-бип (без длинного голосового "Yes, sir")
                    if (on_wake_word_detected) {
                        on_wake_word_detected();
                    }

                    // 2. Минимальная пауза 180 мс под короткий HUD-бип, НЕ съедающая речь пользователя!
                    std::this_thread::sleep_for(std::chrono::milliseconds(180));
                    local_read_index = write_index.load(std::memory_order_acquire);
                    read_index.store(local_read_index, std::memory_order_release);

                    is_recording = true;
                    silence_counter = 0;
                    recording_frames = 0;
                    active_speech_frames = 0;
                    first_speech_frame = -1;
                    command_buffer.clear();
                }
            }
            // ==========================================
            // RECORDING: пишем команду пользователя
            // ==========================================
            else {
                for (const int16_t sample : chunk) {
                    command_buffer.push_back(static_cast<float>(sample) / 32768.0f);
                }

                ++recording_frames;

                if (rms < RMS_THRESHOLD) {
                    ++silence_counter;
                }
                else {
                    if (first_speech_frame < 0) {
                        first_speech_frame = recording_frames - 1;
                    }
                    silence_counter = 0;
                    ++active_speech_frames;
                }

                // Даём 5.6 сек начать фразу и 2.4 сек на паузы между словами
                const int current_silence_limit =
                    (active_speech_frames >= MIN_ACTIVE_SPEECH_FRAMES) ? SPEECH_PAUSE_LIMIT : INITIAL_SILENCE_LIMIT;

                if (silence_counter > current_silence_limit || recording_frames >= MAX_RECORDING_FRAMES) {
                    std::cout << "[VAD] End of speech detected (active frames: "
                        << active_speech_frames << "). Processing..." << std::endl;

                    if (active_speech_frames < MIN_ACTIVE_SPEECH_FRAMES) {
                        std::cout << "[VAD] Only Wake Word spoken (Barge-In Stop). Skipping STT." << std::endl;
                    }
                    else if (on_speech_detected) {
                        // Аккуратно отрезаем лишнюю начальную тишину, оставляя 320 мс (4 чанка) преролла перед первым словом
                        const int preroll_start_frame = (first_speech_frame > 4) ? (first_speech_frame - 4) : 0;
                        const std::size_t sample_offset =
                            static_cast<std::size_t>(preroll_start_frame) * CHUNK_SIZE;
                        if (sample_offset > 0 && sample_offset < command_buffer.size()) {
                            std::vector<float> trimmed(
                                command_buffer.begin() + static_cast<std::ptrdiff_t>(sample_offset),
                                command_buffer.end()
                            );
                            on_speech_detected(trimmed);
                        }
                        else {
                            on_speech_detected(command_buffer);
                        }
                    }

                    if (wake_word_detector != nullptr) {
                        wake_word_detector->reset();
                    }
                    last_wake_ms = steady_now_ms();
                    local_read_index = write_index.load(std::memory_order_acquire);
                    read_index.store(local_read_index, std::memory_order_release);

                    is_recording = false;
                    silence_counter = 0;
                    recording_frames = 0;
                    active_speech_frames = 0;
                    first_speech_frame = -1;
                }
            }
        }
        else {
            std::this_thread::sleep_for(std::chrono::milliseconds(1));
        }
    }
}
