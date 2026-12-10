import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import sources from "../../../../data/build/data_sources.json";
import media from "../../../../public/media/credits.json";
import voiceCast from "@/lib/speech/voicevox-cast.json";
import { Button } from "@/ui/Button";
import { Logo } from "@/ui/Logo";
import { PageHeader } from "@/ui/PageHeader";
import { SectionTitle } from "@/ui/SectionTitle";

export const metadata: Metadata = {
  title: "Nguồn dữ liệu",
  description: "Nguồn và giấy phép của dữ liệu từ vựng, kanji và câu ví dụ trong NiStudy.",
};

const BY_SA = "https://creativecommons.org/licenses/by-sa/4.0/";
const BY = "https://creativecommons.org/licenses/by/4.0/";

/** Giấy phép ghi trong data_sources.json -> liên kết tới văn bản giấy phép. */
function licenceLink(licence: string) {
  if (licence.startsWith("CC BY-SA")) return { href: BY_SA, label: "Văn bản giấy phép CC BY-SA 4.0" };
  if (licence.startsWith("CC BY")) return { href: BY, label: "Văn bản giấy phép CC BY" };
  return null;
}

/** "https://x (ghi chú)" -> { href, extra }. */
function splitUrl(url: string) {
  const m = url.match(/^(https?:\/\/\S+)\s*(.*)$/);
  return m ? { href: m[1], extra: m[2] } : { href: null, extra: url };
}

/** "2026-11-18" -> "18/11/2026". */
function viDate(iso: string) {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

const FONTS = [
  { name: "Be Vietnam Pro", use: "chữ giao diện", href: "https://fonts.google.com/specimen/Be+Vietnam+Pro" },
  { name: "Noto Sans JP", use: "chữ Nhật", href: "https://fonts.google.com/noto/specimen/Noto+Sans+JP" },
  { name: "Klee One", use: "chữ kanji lớn, nét bút", href: "https://fonts.google.com/specimen/Klee+One" },
];

/** Điều khoản dùng giọng của từng nhân vật VOICEVOX (đã đọc 10/12/2026). */
const VOICE_TERMS: Record<string, string> = {
  tsumugi: "https://tsumugi-official.studio.site/rule",
  himari: "https://www.meimeihimari.com/terms-of-use",
  zundamon: "https://zunko.jp/con_ongen_kiyaku.html",
  metan: "https://zunko.jp/con_ongen_kiyaku.html",
  takehiro: "https://voicevox.hiroshiba.jp/term/",
  ryusei: "https://voicevox.hiroshiba.jp/term/",
};

const linkCls = "inline-flex min-h-11 items-center break-all text-base underline underline-offset-4";
const cardCls = "rounded-[28px] bg-sand p-5 lg:bg-paper";
const sumCls =
  "flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden";
const chipCls =
  "inline-flex min-h-8 items-center rounded-[14px] border-2 border-ink bg-paper px-3 text-[14px] leading-[1.3] font-bold lg:bg-sand";

/** Dấu cộng xoay thành trừ khi mở (CSS theo group-open), chỉ trang trí. */
function Plus() {
  return (
    <span aria-hidden="true" className="relative size-5 shrink-0">
      <i className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-ink" />
      <i className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 rounded-full bg-ink transition-transform duration-150 group-open:rotate-90" />
    </span>
  );
}

/** Ảnh thu nhỏ: ảnh dùng chính file, video dùng ảnh poster cùng tên. */
function thumbOf(m: { file: string; kind: string }) {
  return m.kind === "video" ? m.file.replace(/\.\w+$/, "-poster.webp") : m.file;
}

export default function DataSourcesPage() {
  return (
    <div className="min-h-dvh bg-paper lg:bg-ground">
      <header className="mx-auto flex w-full max-w-[760px] items-center justify-between gap-3 px-4 py-3 lg:px-0 lg:pt-6">
        <Link href="/gioi-thieu" className="inline-flex min-h-11 items-center rounded-full">
          <Logo />
        </Link>
        <Button href="/" variant="secondary">
          Về trang chính
        </Button>
      </header>
      <main id="noi-dung" tabIndex={-1} className="mx-auto w-full max-w-[760px] px-4 pt-6 pb-12 lg:px-0">
        <PageHeader
          title="Nguồn dữ liệu"
          mark="dữ liệu"
          meta="Dữ liệu mở mà NiStudy đang dùng. Cảm ơn những người đã tạo ra chúng."
        />

        <ul className="mt-8 flex flex-col gap-4">
          {sources.map((s) => {
            const lic = licenceLink(s.license);
            const url = splitUrl(s.url);
            return (
              <li key={s.name} className={cardCls}>
                <details className="group">
                  <summary className={sumCls}>
                    <div className="min-w-0 py-1">
                      <h2 className="text-[20px] leading-[1.25] font-bold">{s.name}</h2>
                      <p className="mt-1 text-[14px] leading-[1.4] text-ink-2">{s.license}</p>
                    </div>
                    <Plus />
                  </summary>
                  <p className="mt-1 text-[14px] leading-[1.4] text-ink-2">{s.author}</p>
                  <p className="mt-3 text-base">Ngày tải: {viDate(s.downloaded_on)}</p>
                  <p className="mt-2 text-base">{s.note}.</p>
                  <div className="mt-2 flex flex-col">
                    {lic ? (
                      <a className={linkCls} href={lic.href} rel="noopener noreferrer">
                        {lic.label}
                      </a>
                    ) : null}
                    {url.href ? (
                      <a className={linkCls} href={url.href} rel="noopener noreferrer">
                        Trang nguồn
                      </a>
                    ) : null}
                  </div>
                  {url.extra ? <p className="text-[14px] leading-[1.4] text-ink-2">{url.extra}</p> : null}
                </details>
              </li>
            );
          })}
        </ul>

        <section aria-labelledby="hinh-anh-video" className="mt-12">
          <SectionTitle id="hinh-anh-video">Hình ảnh và video</SectionTitle>
          <p className="mt-3 text-base">
            Ảnh và clip ở trang giới thiệu và nền các màn đăng nhập, đăng ký lấy từ các bộ sưu tập mở (Pexels License
            không bắt buộc ghi công, nhưng chúng tôi vẫn ghi). Chúng cho thấy chữ Nhật và cảnh Nhật Bản ngoài đời,
            không phải ảnh của ứng dụng hay người dùng.
          </p>
          <details className="group mt-4 rounded-[28px] bg-sand p-5 lg:bg-paper">
            <summary className={`${sumCls} text-base font-bold`}>
              Xem {media.length} hình ảnh và clip
              <Plus />
            </summary>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {media.map((m) => (
              <li key={m.file} className={`rounded-[22px] border-2 border-hair p-4 flex flex-col gap-4 min-[480px]:flex-row`}>
                <Image
                  src={thumbOf(m)}
                  alt=""
                  width={320}
                  height={180}
                  loading="lazy"
                  unoptimized
                  className="h-36 w-full shrink-0 rounded-[18px] object-cover min-[480px]:size-[88px]"
                />
                <div className="min-w-0 flex-1">
                  <h3 className="text-base leading-[1.3] font-bold">{m.caption}</h3>
                  <p className="mt-1 text-[14px] leading-[1.4] text-ink-2">
                    {m.kind === "video" ? "Video" : "Ảnh"}: “{m.title}”, {m.creator}
                  </p>
                  <p className="mt-2 text-[14px] leading-[1.4]">
                    Giấy phép: <span className={chipCls}>{m.license}</span>
                  </p>
                  <p className="mt-2 text-[14px] leading-[1.4] text-ink-2">Thay đổi: {m.changes}</p>
                  <div className="mt-1 flex flex-col">
                    <a className={linkCls} href={m.license_url} rel="noopener noreferrer">
                      Văn bản giấy phép {m.license}
                    </a>
                    <a className={linkCls} href={m.source_url} rel="noopener noreferrer">
                      Trang nguồn ({m.via})
                    </a>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          </details>
        </section>

        <div className="mt-12 flex flex-col gap-8">
          <section>
            <SectionTitle>Dữ liệu tự biên soạn</SectionTitle>
            <p className="mt-3 text-base">
              Nghĩa tiếng Việt do dự án tự biên soạn, là bản dịch phái sinh từ nghĩa tiếng Anh của JMdict và KANJIDIC2, nên
              được phát hành theo{" "}
              <a className="underline underline-offset-4" href={BY_SA} rel="noopener noreferrer">
                CC BY-SA 4.0
              </a>
              . Âm Hán Việt chính được chọn trong các âm của KANJIDIC2.
            </p>
          </section>
          <section>
            <SectionTitle>Mã nguồn và dữ liệu tách giấy phép</SectionTitle>
            <p className="mt-3 text-base">
              Mã nguồn của NiStudy dùng giấy phép MIT. Giấy phép MIT không áp dụng cho thư mục dữ liệu <code>data/</code>: dữ
              liệu ở đó theo CC BY-SA 4.0, tách khỏi MIT. Câu ví dụ Tatoeba (CC BY) chưa được dùng; nếu thêm sau này sẽ ghi ở
              trang này.
            </p>
          </section>
          <section>
            <SectionTitle>Danh sách JLPT không chính thức</SectionTitle>
            <p className="mt-3 text-base">
              Danh sách từ vựng và kanji theo cấp N5, N4 lấy từ tanos.co.uk là danh sách không chính thức, không phải đề thi
              JLPT. Câu hỏi luyện thi do dự án tự soạn, không dùng đề JLPT thật.
            </p>
          </section>
        </div>

        <section aria-labelledby="phong-chu" className="mt-12">
          <SectionTitle id="phong-chu">Phông chữ</SectionTitle>
          <p className="mt-3 text-base">
            Các phông chữ dưới đây lấy từ Google Fonts và dùng theo giấy phép SIL Open Font License 1.1.
          </p>
          <ul className="mt-3 flex flex-col">
            {FONTS.map((f) => (
              <li key={f.name} className="flex flex-col py-1">
                <span className="text-base">
                  <strong>{f.name}</strong>: {f.use}
                </span>
                <a className={linkCls} href={f.href} rel="noopener noreferrer">
                  Trang phông {f.name} trên Google Fonts
                </a>
              </li>
            ))}
          </ul>
          <a className={linkCls} href="https://openfontlicense.org" rel="noopener noreferrer">
            Văn bản giấy phép SIL Open Font License 1.1
          </a>
        </section>

        <section aria-labelledby="giong-noi" className="mt-12" data-testid="voice-credits">
          <SectionTitle id="giong-noi">Giọng nói nhân vật</SectionTitle>
          <p className="mt-3 text-base">
            Hội thoại ở các bài Nghe, Kaiwa, Nói theo và phần Nghe của thi thử có thể dùng âm thanh dựng sẵn bằng phần mềm{" "}
            <a className="underline underline-offset-4" href="https://voicevox.hiroshiba.jp/" rel="noopener noreferrer">
              VOICEVOX
            </a>
            . Các tệp âm thanh chỉ để nghe trong ứng dụng, không cung cấp để tải về. Mỗi giọng theo điều khoản của nhân vật
            tương ứng.
          </p>
          <ul className="mt-3 flex flex-col">
            {Object.entries(voiceCast.voices).map(([key, v]) => (
              <li key={key} className="flex flex-col py-1">
                <span className="text-base">
                  <strong lang="ja">VOICEVOX:{v.credit}</strong>
                </span>
                <a className={linkCls} href={VOICE_TERMS[key] ?? "https://voicevox.hiroshiba.jp/term/"} rel="noopener noreferrer">
                  Điều khoản sử dụng giọng {v.credit}
                </a>
              </li>
            ))}
          </ul>
          <a className={linkCls} href="https://voicevox.hiroshiba.jp/term/" rel="noopener noreferrer">
            Điều khoản của phần mềm VOICEVOX
          </a>
        </section>

        <p className="mt-10">
          <Button href="/dang-nhap" variant="ghost" className="-ml-4">
            Đăng nhập
          </Button>
        </p>
      </main>
    </div>
  );
}
