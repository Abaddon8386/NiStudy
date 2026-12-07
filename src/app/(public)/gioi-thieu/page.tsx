import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import kanjiDetails from "../../../../data/build/kanji_details.json";
import vocabDetails from "../../../../data/build/vocab_details.json";
import { buildHanVietData } from "@/components/landing/hanviet";
import { AppDemo } from "@/components/landing/app-demo";
import { HanVietLookup } from "@/components/landing/hanviet-lookup";
import { FEEDBACK_URL } from "@/components/legal/legal-page";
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
  description: "NiStudy: học tiếng Nhật miễn phí cho người Việt. Nghe, nói, đọc, kanji qua âm Hán Việt.",
};

// Dựng lúc build từ dữ liệu thật; chỉ âm Hán Việt + cách đọc (không có nghĩa nháp).
const hanViet = buildHanVietData(kanjiDetails, vocabDetails);

interface SceneProps {
  id: string;
  /** Tên ngắn của cảnh cho chỉ báo "02 / 06". */
  label: string;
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

function Scene({ id, label, tag, heading, ruby, size = "std", vi, extra, children, media, tone, labelledBy }: SceneProps) {
  const reading = rubyToReading(ruby);
  return (
    <section id={id} className="sc" data-label={label} data-size={size} data-tone={tone} aria-labelledby={labelledBy ?? `${id}-h`}>
      {media}
      <div className="sc-body">
        {tag ? (
          <Reveal as="div" style={{ "--base": "0ms" } as CSSProperties}>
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
            label="Xin chào"
            size="hero"
            labelledBy="lp-title"
            ruby="はじめまして"
            media={<SceneMedia src="/media/chochin-dem-poster.webp" clip={{ base: "/media/chochin-dem" }} priority />}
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
            label="Nghe"
            tag="Nghe"
            ruby="次[つぎ]は 高田馬場[たかだのばば]"
            vi="Ga tới: Takadanobaba."
            media={<SceneMedia src="/media/tau-tozai-waseda-poster.webp" clip={{ base: "/media/tau-tozai-waseda" }} />}
          />

          <Scene
            id="noi"
            label="Nói"
            tag="Nói"
            ruby="ラーメンを ください"
            vi="Cho tôi một bát ramen."
            media={<SceneMedia src="/media/canh-den-long-gion.webp" position="50% 60%" />}
          />

          <Scene
            id="kanji"
            label="Kanji"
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
            label="Đọc"
            tag="Đọc"
            ruby="出口[でぐち]"
            vi="Lối ra."
            media={<SceneMedia src="/media/bien-chi-duong-shinjuku.webp" position="50% 40%" />}
          />

          <Scene
            id="muc-tieu"
            label="Cố lên"
            ruby="頑張[がんば]って"
            tone="fuji"
            heading={
              <Reveal as="div">
                <h2 id="muc-tieu-h" className="sc-h2">
                  Cố lên!
                </h2>
              </Reveal>
            }
            media={<SceneMedia src="/media/phu-si-ben-ho-poster.webp" clip={{ base: "/media/phu-si-ben-ho" }} />}
          >
            <SessionCta primary="onHero" showSecondary={false} primaryLabel="Bắt đầu học" />
          </Scene>
        </div>

        <section className="app" aria-labelledby="app-h">
          <h2 id="app-h" className="app-h">
            <Reveal as="span">Nhìn thử app</Reveal>
          </h2>
          <AppDemo />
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
            <Link href="/chinh-sach-rieng-tu">Chính sách quyền riêng tư</Link>
            <Link href="/dieu-khoan">Điều khoản</Link>
            <a href={FEEDBACK_URL} target="_blank" rel="noopener noreferrer">
              Góp ý<span className="sr-only"> (mở tab mới)</span>
            </a>
            <Link href="/dang-ky">Đăng ký</Link>
            <Link href="/dang-nhap">Đăng nhập</Link>
          </nav>
        </div>
        <p className="lp-foot-credit">Ảnh và video ghi nguồn tại trang Nguồn dữ liệu.</p>
      </footer>
    </LandingShell>
  );
}
