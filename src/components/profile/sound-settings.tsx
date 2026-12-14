"use client";

import { useEffect, useState } from "react";
import { SectionTitle } from "@/ui/SectionTitle";
import { Notice } from "@/ui/Notice";
import { Panel } from "@/ui/Panel";
import { Switch } from "@/ui/Switch";
import { ChipGroup } from "@/ui/ChipGroup";
import {
  CAST_KEYS,
  VOICE_SAMPLE_TEXT,
  castInfo,
  castShowcase,
  playClipSequence,
  sampleUrl,
  stopSpeaking,
  useVoiceCast,
  type VoiceCastChoice,
  VOICE_STYLES,
  needsNetwork,
  speak,
  useAutoSpeak,
  useJapaneseVoice,
  usePerSpeakerVoices,
  useVoiceStyle,
  writeVoiceRef,
  type VoiceStyleId,
} from "@/lib/speech";

/**
 * Mục "Âm thanh" của Cài đặt (FR-C2, V1): chọn giọng tiếng Nhật có sẵn trên thiết bị, kiểu giọng (cao độ/tốc độ),
 * mỗi nhân vật một giọng, tự phát khi lật thẻ. Mọi tùy chọn chỉ lưu trên thiết bị này.
 */
export function SoundSettings() {
  const { status, voice, voices } = useJapaneseVoice();
  const [autoSpeak, setAutoSpeak] = useAutoSpeak();
  const [styleId, setStyle] = useVoiceStyle();
  const [perSpeaker, setPerSpeaker] = usePerSpeakerVoices();
  const [castChoice, setCast] = useVoiceCast();
  const ready = status === "ready";
  const [tuneOpen, setTuneOpen] = useState(false);
  // Thiếu giọng tiếng Nhật thì mở sẵn để hiện thông báo và cách cài.
  const noVoice = status === "unsupported" || status === "no-voice";
  const tuneShown = tuneOpen || noVoice;

  // Mục này hiện sau khi hồ sơ tải xong nên trình duyệt không tự cuộn tới #am-thanh.
  useEffect(() => {
    if (window.location.hash === "#am-thanh") document.getElementById("am-thanh")?.scrollIntoView();
  }, []);

  const styleHint = VOICE_STYLES.find((s) => s.id === styleId)?.hint ?? "";

  return (
    <section id="am-thanh" aria-labelledby="sound-h" className="flex scroll-mt-20 flex-col gap-4">
      <SectionTitle id="sound-h">Âm thanh</SectionTitle>
      <Panel rows>
        <div className="py-4" data-testid="cast-settings">
          <fieldset className="min-w-0">
            <legend className="p-0 text-base font-bold">Giọng nhân vật cho Nghe và Kaiwa</legend>
            <p className="mt-1 text-[14px] leading-[1.4] text-ink-2">
              Giọng nhân vật VOICEVOX dựng sẵn, nghe giống nhau trên mọi thiết bị. Thẻ, từ vựng, bài đọc và ngữ pháp vẫn dùng giọng
              của máy.
            </p>
            <ul className="mt-3 flex flex-col gap-3" data-testid="cast-list">
              {CAST_KEYS.map((k) => {
                const selected = castChoice === k;
                const show = castShowcase(k);
                const info = castInfo(k);
                return (
                  <li
                    key={k}
                    className={`slab flex items-center gap-2 rounded-[18px] py-1 pr-2 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-ink ${
                      selected ? "bg-marker" : "bg-paper"
                    }`}
                  >
                    <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 pl-4">
                      <input
                        type="radio"
                        name="voice-cast"
                        value={k}
                        checked={selected}
                        onChange={() => setCast(k)}
                        className="peer sr-only"
                      />
                      <span
                        aria-hidden="true"
                        className="size-5 shrink-0 rounded-full border-2 border-ink bg-paper peer-checked:bg-ink peer-checked:shadow-[inset_0_0_0_3px_var(--paper,#fff)]"
                      />
                      <span className="min-w-0">
                        <span className="block text-base font-bold">{info.label}</span>
                        <span className={`block text-[14px] leading-[1.4] ${selected ? "text-ink" : "text-ink-2"}`}>{info.hint}</span>
                        <span
                          title={show.map((v) => `VOICEVOX:${v.credit}`).join(" · ")}
                          className={`block text-[14px] leading-[1.4] ${selected ? "text-ink" : "text-ink-2"}`}
                        >
                          Giọng: {show.map((v, i) => (
                            <span key={v.key}>
                              {i > 0 ? " · " : null}
                              <span className="whitespace-nowrap">{v.romaji}</span>
                            </span>
                          ))}{" "}
                          <span className="whitespace-nowrap">(VOICEVOX)</span>
                        </span>
                      </span>
                    </label>
                    <button
                      type="button"
                      aria-label={`Nghe thử ${info.label}`}
                      onClick={() => {
                        stopSpeaking();
                        playClipSequence(show.map((v) => ({ url: sampleUrl(v.key), fallback: { text: "" } })), 1);
                      }}
                      className="press min-h-11 shrink-0 rounded-full border-2 border-ink bg-paper px-4 text-base font-bold hover:bg-sand"
                    >
                      Nghe thử
                    </button>
                  </li>
                );
              })}
              <li
                className={`slab flex items-center gap-2 rounded-[18px] py-1 pr-2 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-ink ${
                  castChoice === "device" ? "bg-marker" : "bg-paper"
                }`}
              >
                <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 pl-4">
                  <input
                    type="radio"
                    name="voice-cast"
                    value="device"
                    checked={castChoice === "device"}
                    onChange={() => setCast("device" satisfies VoiceCastChoice)}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className="size-5 shrink-0 rounded-full border-2 border-ink bg-paper peer-checked:bg-ink peer-checked:shadow-[inset_0_0_0_3px_var(--paper,#fff)]"
                  />
                  <span className="min-w-0">
                    <span className="block text-base font-bold">Giọng của máy</span>
                    <span className={`block text-[14px] leading-[1.4] ${castChoice === "device" ? "text-ink" : "text-ink-2"}`}>
                      Dùng giọng tiếng Nhật có sẵn trên thiết bị, kèm kiểu giọng bên dưới.
                    </span>
                  </span>
                </label>
              </li>
            </ul>
            <p className="mt-2 text-[14px] leading-[1.4] text-ink-2" data-testid="cast-note">
              Kiểu giọng và &quot;Mỗi nhân vật một giọng&quot; chỉ áp dụng cho giọng của máy, không đổi giọng nhân vật.
            </p>
          </fieldset>
        </div>

        <div className="py-2">
          <Switch
            label="Tự phát âm khi lật thẻ"
            description={
              ready
                ? "Phát cách đọc ngay khi bạn lật thẻ. Chỉ lưu trên thiết bị này."
                : "Cần giọng tiếng Nhật trên thiết bị."
            }
            checked={ready && autoSpeak}
            disabled={!ready}
            onChange={setAutoSpeak}
          />
        </div>

        <div className="py-2">
          <button
            type="button"
            aria-expanded={tuneShown}
            aria-controls="tune-region"
            onClick={() => setTuneOpen((o) => !o)}
            className="press flex min-h-11 w-full items-center justify-between gap-3 text-left text-base font-bold"
          >
            Tùy chỉnh giọng máy
            <span aria-hidden="true" className={`text-[20px] leading-none transition-transform duration-[120ms] ${tuneShown ? "rotate-180" : ""}`}>
              ⌄
            </span>
          </button>
          <div id="tune-region" role="region" aria-label="Tùy chỉnh giọng máy" hidden={!tuneShown} data-testid="tune-region">
        <div className="py-4" data-testid="voice-status">
          {status === "checking" ? (
            <p role="status" className="text-base text-ink-2">
              Đang kiểm tra giọng tiếng Nhật…
            </p>
          ) : ready ? (
            <p role="status" className="text-base">
              Đang dùng giọng <span className="font-bold">{voice?.name}</span>
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              <Notice tone="warn">
                {status === "unsupported"
                  ? "Trình duyệt này chưa hỗ trợ phát âm. Thiết bị chưa có giọng tiếng Nhật."
                  : "Thiết bị chưa có giọng tiếng Nhật."}{" "}
                Mọi bài học vẫn dùng được, không cần âm thanh.
              </Notice>
              <details className="text-base" open data-testid="voice-install-help">
                <summary className="min-h-11 cursor-pointer py-2 font-medium">Cách cài giọng tiếng Nhật</summary>
                <ul className="mt-1 list-disc space-y-2 pl-5 text-[14px] leading-[1.5] text-ink-2">
                  <li>
                    Windows: Cài đặt, Thời gian và ngôn ngữ, Giọng nói (hoặc Ngôn ngữ và khu vực), thêm tiếng Nhật rồi tải gói giọng
                    nói.
                  </li>
                  <li>
                    Android: Cài đặt, Quản lý chung, Ngôn ngữ, Chuyển văn bản thành giọng nói, tải dữ liệu giọng tiếng Nhật.
                  </li>
                  <li>
                    iPhone và iPad: Cài đặt, Trợ năng, Nội dung được đọc, Giọng nói, Tiếng Nhật, tải một giọng.
                  </li>
                </ul>
                <p className="mt-2 text-[14px] leading-[1.5] text-ink-2">Sau khi cài, mở lại trình duyệt rồi quay lại trang này.</p>
              </details>
            </div>
          )}
        </div>

        {ready ? (
          <>
            <div className="py-4">
              <fieldset className="min-w-0">
                <legend className="p-0 text-base font-bold">Giọng đọc</legend>
                <p className="mt-1 text-[14px] leading-[1.4] text-ink-2">
                  {voices.length > 1
                    ? `Thiết bị có ${voices.length} giọng tiếng Nhật. Chọn giọng mặc định cho mọi bài.`
                    : "Thiết bị có 1 giọng tiếng Nhật. Cài thêm giọng trong cài đặt hệ thống để có lựa chọn."}
                </p>
                <ul className="mt-3 flex flex-col gap-3" data-testid="voice-list">
                  {voices.map((v) => {
                    const selected = v.voiceURI === voice?.voiceURI;
                    return (
                      <li
                        key={v.voiceURI}
                        className={`slab flex items-center gap-2 rounded-[18px] py-1 pr-2 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-ink ${
                          selected ? "bg-marker" : "bg-paper"
                        }`}
                      >
                        <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 pl-4">
                          <input
                            type="radio"
                            name="voice"
                            value={v.voiceURI}
                            checked={selected}
                            onChange={() => writeVoiceRef({ voiceURI: v.voiceURI, name: v.name })}
                            className="peer sr-only"
                          />
                          <span
                            aria-hidden="true"
                            className="size-5 shrink-0 rounded-full border-2 border-ink bg-paper peer-checked:bg-ink peer-checked:shadow-[inset_0_0_0_3px_var(--paper,#fff)]"
                          />
                          <span className="min-w-0">
                            <span className="block text-base font-bold [overflow-wrap:anywhere]">{v.name}</span>
                            <span className={`block text-[14px] leading-[1.4] ${selected ? "text-ink" : "text-ink-2"}`}>
                              {v.lang}
                              {needsNetwork(v) ? " · Cần mạng" : " · Chạy trên máy"}
                            </span>
                          </span>
                        </label>
                        <button
                          type="button"
                          aria-label={`Nghe thử giọng ${v.name}`}
                          onClick={() => speak(VOICE_SAMPLE_TEXT, v)}
                          className="press min-h-11 shrink-0 rounded-full border-2 border-ink bg-paper px-4 text-base font-bold hover:bg-sand"
                        >
                          Nghe thử
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </fieldset>
            </div>

            <div className="py-4">
              <ChipGroup<VoiceStyleId>
                legend="Kiểu giọng"
                name="voice-style"
                value={styleId}
                options={VOICE_STYLES.map((s) => ({ value: s.id, label: s.label }))}
                onChange={(id) => {
                  setStyle(id);
                  // Kiểu mới đã được ghi nên câu mẫu nghe đúng kiểu vừa chọn.
                  speak(VOICE_SAMPLE_TEXT, voice);
                }}
                hint="Kiểu giọng chỉ chỉnh cao độ và tốc độ của giọng đã chọn, nên mỗi máy nghe khác nhau."
              />
              <p className="mt-2 text-[14px] leading-[1.4] text-ink-2" data-testid="voice-style-hint">
                {styleHint}
              </p>
            </div>

            <div className="py-2">
              <Switch
                label="Mỗi nhân vật một giọng"
                description={
                  voices.length > 1
                    ? "Bài nghe và kaiwa: nhân vật đầu dùng giọng đã chọn, nhân vật sau dùng giọng khác."
                    : "Máy chỉ có 1 giọng tiếng Nhật nên nhân vật được phân biệt bằng cao độ."
                }
                checked={perSpeaker}
                onChange={setPerSpeaker}
              />
            </div>
          </>
        ) : null}

          </div>
        </div>
      </Panel>
    </section>
  );
}
