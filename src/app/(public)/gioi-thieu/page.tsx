import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import credits from "../../../../public/media/credits.json";
import kanjiDetails from "../../../../data/build/kanji_details.json";
import vocabDetails from "../../../../data/build/vocab_details.json";
import { buildHanVietData } from "@/components/landing/hanviet";
import { HanVietLookup } from "@/components/landing/hanviet-lookup";
import { JaRuby } from "@/components/landing/ja-ruby";
import { LandingShell } from "@/components/landing/landing-shell";
import { ListenButton } from "@/components/landing/listen-button";
import { SceneMedia } from "@/components/landing/scene-media";
import { SessionCta } from "@/components/landing/session-cta";
import { SmoothScroll } from "@/components/landing/smooth-scroll";
import { Logo } from "@/ui/Logo";
import { Reveal } from "@/ui/motion/Reveal";
import { rubyToReading } from "@/ui/ruby-parse";
import "@/components/landing/landing.css";

export const metadata: Metadata = {
  title: "Giới thiệu",
  description: "Nihongo: học tiếng Nhật miễn phí cho người Việt. Nghe, nói, đọc, kanji qua âm Hán Việt.",
};

// Dựng lúc build từ dữ liệu thật; chỉ âm Hán Việt + cách đọc (không có nghĩa nháp).
const hanViet = buildHanVietData(kanjiDetails, vocabDetails);

/** Các ảnh/video dùng trên trang; tác giả và giấy phép lấy từ credits.json để chân trang luôn khớp. */
const MEDIA = [
  "chochin-dem.mp4",
  "tau-tozai-waseda.mp4",
  "canh-den-long-gion.webp",
  "torii-fushimi-inari.webp",
  "bien-chi-duong-shinjuku.webp",
  "phu-si-ben-ho.mp4",
  "canh-kodaiji-dem-thu.webp",
];
const CREDITED = MEDIA.map((f) => {
  const c = credits.find((x) => x.file === `/media/${f}`);
  if (!c) throw new Error(`Thiếu ${f} trong credits.json`);
  return c;
});

interface SceneProps {
  id: string;
  /** Nhãn kỹ năng 1-3 chữ (tiêu đề h2 của cảnh). Cảnh không có nhãn thì tự truyền `heading`. */
  tag?: string;
  heading?: ReactNode;
  ruby: string;
  /** Cỡ chữ Nhật: "hero" lớn nhất, "kanji" cho chữ Hán đơn. */
  size?: "hero" | "std" | "kanji";
  vi?: string;
  extra?: ReactNode;
  children?: ReactNode;
  media: ReactNode;
  tone?: string;
  labelledBy?: string;
}

function Scene({ id, tag, heading, ruby, size = "std", vi, extra, children, media, tone, labelledBy }: SceneProps) {
  const reading = rubyToReading(ruby);
  return (
    <section id={id} className="sc" data-size={size} data-tone={tone} aria-labelledby={labelledBy ?? `${id}-h`}>
      {media}
      <div className="sc-body">
        {tag ? (
          <Reveal as="div">
            <h2 id={`${id}-h`} className="sc-tag">
              {tag}
            </h2>
          </Reveal>
        ) : null}
        <Reveal index={1} className="sc-say">
          <p lang="ja" className={`sc-ja ${size === "kanji" ? "font-kanji" : "font-jp"}`}>
            <JaRuby text={ruby} />
          </p>
          <ListenButton text={reading} label={reading} />
        </Reveal>
        {heading}
        {extra}
        {vi ? (
          <Reveal as="p" index={2} className="sc-vi">
            {vi}
          </Reveal>
        ) : null}
        {children ? (
          <Reveal index={3} className="sc-row">
            {children}
          </Reveal>
        ) : null}
      </div>
    </section>
  );
}

export default function LandingPage() {
  return (
    <LandingShell>
      <SmoothScroll />
      <header className="lp-nav">
        <Link href="/gioi-thieu" className="inline-flex min-h-11 items-center">
          <Logo tone="light" />
        </Link>
      </header>

      <main id="noi-dung" tabIndex={-1}>
        <div className="lp-scenes">
          <Scene
            id="mo-dau"
            size="hero"
            labelledBy="lp-title"
            ruby="はじめまして"
            media={<SceneMedia src="/media/chochin-dem-poster.webp" clip={{ base: "/media/chochin-dem", webm: true }} priority />}
            heading={
              <Reveal as="div">
                <h1 id="lp-title" className="sc-h1">
                  Tiếng Nhật, bắt đầu từ hôm nay.
                </h1>
              </Reveal>
            }
            extra={<Reveal as="p" index={2} className="sc-vi">Rất vui được gặp bạn.</Reveal>}
          >
            <SessionCta primary="onHero" secondary="secondary" secondarySize="md" />
          </Scene>

          <Scene
            id="nghe"
            tag="Nghe"
            ruby="次[つぎ]は 新宿[しんじゅく]"
            vi="Ga tới: Shinjuku."
            media={<SceneMedia src="/media/tau-tozai-waseda-poster.webp" clip={{ base: "/media/tau-tozai-waseda", webm: false }} />}
          />

          <Scene
            id="noi"
            tag="Nói"
            ruby="ラーメンを ください"
            vi="Cho tôi một bát ramen."
            media={<SceneMedia src="/media/canh-den-long-gion.webp" position="50% 60%" />}
          />

          <Scene
            id="kanji"
            tag="Kanji"
            size="kanji"
            ruby="学[がっ]校[こう]"
            vi="Trường học."
            media={<SceneMedia src="/media/torii-fushimi-inari.webp" />}
            extra={
              <Reveal as="p" index={2} className="sc-hv">
                HỌC HIỆU
              </Reveal>
            }
          />

          <Scene
            id="doc"
            tag="Đọc"
            ruby="出口[でぐち]"
            vi="Lối ra."
            media={<SceneMedia src="/media/bien-chi-duong-shinjuku.webp" position="50% 40%" />}
          />

          <Scene
            id="muc-tieu"
            ruby="頑張[がんば]って"
            tone="fuji"
            heading={
              <Reveal as="div">
                <h2 id="muc-tieu-h" className="sc-h2">
                  Đỗ N5. Rồi N4.
                </h2>
              </Reveal>
            }
            media={<SceneMedia src="/media/phu-si-ben-ho-poster.webp" clip={{ base: "/media/phu-si-ben-ho", webm: true }} />}
          >
            <SessionCta primary="onHero" showSecondary={false} primaryLabel="Bắt đầu" />
          </Scene>
        </div>

        <section className="app" aria-labelledby="app-h">
          <h2 id="app-h" className="app-h">
            <Reveal as="span">Nhìn thử app</Reveal>
          </h2>
          <ul className="app-grid">
            <Reveal as="li" className="app-item">
              <div className="mock mock-card" aria-hidden="true">
                <span lang="ja" className="font-kanji mock-kanji">
                  学
                </span>
                <span className="mock-hv">HỌC</span>
                <span lang="ja" className="font-jp mock-on">
                  ガク · まな.ぶ
                </span>
              </div>
              <p className="app-cap">Kanji</p>
            </Reveal>
            <Reveal as="li" index={1} className="app-item">
              <div className="mock mock-chat" aria-hidden="true">
                <p lang="ja" className="font-jp bub bub-them">
                  いらっしゃいませ！
                </p>
                <p lang="ja" className="font-jp bub bub-me">
                  ラーメンを ください
                </p>
                <p lang="ja" className="font-jp bub bub-alt">
                  さようなら
                </p>
              </div>
              <p className="app-cap">Hội thoại</p>
            </Reveal>
            <Reveal as="li" index={2} className="app-item">
              <div className="mock mock-rec" aria-hidden="true">
                <p lang="ja" className="font-jp mock-say">
                  ありがとう
                </p>
                <span className="rec-btn">
                  <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="9" y="3" width="6" height="12" rx="3" fill="currentColor" />
                    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
                  </svg>
                </span>
                <span className="rec-bars">
                  <i />
                  <i />
                  <i />
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
              </div>
              <p className="app-cap">Nói</p>
            </Reveal>
          </ul>
        </section>

        <section className="hv" aria-labelledby="hv-h">
          <div className="hv-wrap">
            <h2 id="hv-h" className="hv-h">
              <Reveal as="span">Gõ âm Hán Việt</Reveal>
            </h2>
            <Reveal index={1}>
              <HanVietLookup data={hanViet} />
            </Reveal>
          </div>
        </section>

        <section className="sc sc-cta" data-size="std" aria-labelledby="cta-h">
          <SceneMedia src="/media/canh-kodaiji-dem-thu.webp" />
          <div className="sc-body">
            <Reveal className="sc-say">
              <p lang="ja" className="sc-ja font-jp">
                <JaRuby text="行[い]ってきます" />
              </p>
              <ListenButton text={rubyToReading("行[い]ってきます")} label="いってきます" />
            </Reveal>
            <Reveal as="div" index={1}>
              <h2 id="cta-h" className="sc-h2">
                Chuyến đi bắt đầu ở đây.
              </h2>
            </Reveal>
            <Reveal index={2} className="sc-row">
              <SessionCta primary="onHero" secondary="secondary" secondarySize="md" />
            </Reveal>
          </div>
        </section>
      </main>

      <footer className="lp-foot">
        <div className="lp-foot-top">
          <Logo tone="light" />
          <nav aria-label="Liên kết cuối trang" className="lp-foot-links">
            <Link href="/nguon-du-lieu">Nguồn dữ liệu</Link>
            <Link href="/dang-ky">Đăng ký</Link>
            <Link href="/dang-nhap">Đăng nhập</Link>
            <a href="#noi-dung">Lên đầu trang</a>
          </nav>
        </div>
        <p className="lp-foot-credit">
          Ảnh và video:{" "}
          {CREDITED.map((c, i) => (
            <span key={c.file}>
              {i > 0 ? "; " : ""}
              {c.creator.split(",")[0]} ({c.license})
            </span>
          ))}
          . Chi tiết ở trang Nguồn dữ liệu.
        </p>
      </footer>
    </LandingShell>
  );
}
