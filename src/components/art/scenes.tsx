import type { CSSProperties } from "react";
import { A, ART_FONT, ART_FONT_SANS } from "./palette";
import { Birds, Blossoms, Cloud, Glow, Grad, Lantern, Petals, Stars, Steam, Svg, useUid } from "./parts";
import { FUJI, SNOW, Torii, rng } from "./shapes";

/*
 * Mỗi cảnh: viewBox 800×480, chủ thể nằm ở nửa phải và dải y≈110–370 (khung hero crop theo `slice`,
 * nửa trái bị mờ dần vào nền khối màu). Hình tự vẽ bằng khối phẳng, cùng bảng màu với tranh Phú Sĩ.
 */
const jp = (size: number, extra?: CSSProperties): CSSProperties => ({ fontFamily: ART_FONT, fontSize: size, fontWeight: 700, ...extra });
const sans = (size: number, extra?: CSSProperties): CSSProperties => ({ fontFamily: ART_FONT_SANS, fontSize: size, fontWeight: 800, ...extra });
const delay = (s: number): CSSProperties => ({ animationDelay: `${s}s` });

/** 今 Ôn tập: Phú Sĩ lúc bình minh (biến thể sáng của tranh hoàng hôn). */
export function FujiDawn() {
  const { id, ref } = useUid();
  return (
    <Svg>
      <defs>
        <Grad id={id("s")} stops={[[0, "#3a3470"], [0.36, "#8a62a0"], [0.58, "#e58aa0"], [0.74, "#ffb98a"], [0.86, "#ffe3a8"]]} />
        <Grad id={id("f")} h stops={[[0, "#4a4585"], [0.5, "#6b5a9a"], [1, "#b08ab4"]]} />
        <Grad id={id("l")} stops={[[0, "#d8909f"], [0.3, "#7a5a92"], [1, "#2a2a5a"]]} />
        <Glow id={id("g")} color="#fff3c4" />
      </defs>
      <rect width="800" height="480" fill={ref("s")} />
      <Stars n={22} seed={2} box={[0, 10, 800, 230]} />
      <circle cx="650" cy="266" r="170" fill={ref("g")} />
      <circle cx="650" cy="262" r="28" fill={A.sunPale} />
      <g className="art-drift" fill="#ffd0b8" opacity="0.85">
        <Cloud x={150} y={130} s={0.7} />
        <Cloud x={610} y={92} s={0.5} />
      </g>
      <Birds x={300} y={150} n={4} color="#5b4a86" />
      <path d="M380 340 L470 300 L540 318 L620 288 L700 312 L800 296 V370 H380Z" fill="#b48ab8" opacity=".55" />
      <path d="M0 338 L90 306 L170 328 L260 296 L360 332 L800 326 L800 370 L0 370Z" fill="#8a6aa8" opacity="0.7" />
      <g transform="translate(70 -40) scale(.6)">
        <path d={FUJI} fill={ref("f")} />
        <path d={SNOW} fill="#fff0ea" />
        <path d="M648 314 C 676 356 720 410 790 458 C 910 540 1070 610 1270 652" fill="none" stroke="#ffd9c4" strokeWidth="6" opacity=".55" />
      </g>
      <g className="art-drift" fill="#ffe0cc" opacity="0.8" style={delay(-6)}>
        <Cloud x={300} y={290} s={0.6} />
        <Cloud x={700} y={304} s={0.5} />
      </g>
      <path d="M0 356 Q 30 342 62 352 Q 100 338 140 352 Q 190 340 240 354 L 800 354 L800 366 L0 366Z" fill="#3b2f5e" />
      <rect y="352" width="800" height="130" fill={ref("l")} />
      <Torii x={520} base={372} h={44} />
      <path d="M498 380 H542 M502 392 H538" stroke="#c7352a" strokeWidth="3" opacity=".35" />
      <g transform="translate(70 742) scale(.6 -.6)" opacity="0.3">
        <path d={FUJI} fill="#4a4585" />
        <path d={SNOW} fill="#fff0ea" />
      </g>
      <g className="art-shimmer" fill={A.sun}>
        <rect x="590" y="372" width="110" height="4" rx="2" opacity=".7" />
        <rect x="570" y="396" width="150" height="4" rx="2" opacity=".5" />
        <rect x="610" y="422" width="80" height="3" rx="1.5" opacity=".6" />
      </g>
      <path d="M830 40 C 740 36 660 70 560 66" stroke={A.trunk} strokeWidth="8" fill="none" strokeLinecap="round" />
      <Blossoms cx={690} cy={58} rx={120} ry={34} seed={11} n={[7, 11, 9]} />
      <Petals n={8} seed={5} box={[420, 30, 800, 200]} fall={170} />
    </Svg>
  );
}

/** 文 Ngữ pháp: bàn viết với nghiên mực, bút lông, cuộn giấy; cửa shoji nhìn ra vườn. */
export function GrammarDesk() {
  const { id, ref } = useUid();
  return (
    <Svg>
      <defs>
        <Grad id={id("w")} stops={[[0, "#2b2347"], [1, "#44345a"]]} />
        <Grad id={id("s")} stops={[[0, "#5a3f86"], [0.55, "#e07a8f"], [0.85, "#ffd27a"]]} />
        <Glow id={id("l")} color={A.gold} />
      </defs>
      <rect width="800" height="480" fill={ref("w")} />
      <rect x="440" y="56" width="340" height="260" fill={ref("s")} />
      <Stars n={12} seed={6} box={[530, 64, 776, 170]} />
      <circle cx="700" cy="196" r="24" fill={A.sunPale} opacity=".9" />
      <g transform="translate(486 110) scale(.22)">
        <path d={FUJI} fill="#4b4683" />
        <path d={SNOW} fill={A.snow} />
      </g>
      <path d="M440 262 Q 540 236 640 258 T 780 250 L780 316 L440 316Z" fill={A.ink2} />
      <path d="M488 270 C 492 240 500 220 508 198" stroke={A.trunk} strokeWidth="9" fill="none" strokeLinecap="round" />
      <Blossoms cx={512} cy={190} rx={52} ry={34} seed={4} n={[6, 9, 7]} k={0.9} />
      <Petals n={7} seed={8} box={[470, 90, 770, 200]} fall={130} />
      <rect x="440" y="56" width="85" height="260" fill={A.paper} opacity=".94" />
      <g stroke={A.ink} strokeWidth="5" opacity=".9">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <path key={i} d={`M${Math.round(440 + i * 56.7)} 56 V316`} />
        ))}
        {[0, 1, 2, 3, 4].map((i) => (
          <path key={i} d={`M440 ${56 + i * 65} H780`} />
        ))}
      </g>
      <rect x="440" y="56" width="340" height="260" fill="none" stroke={A.night} strokeWidth="11" />
      <g>
        <path d="M92 40 V58" stroke={A.woodDark} strokeWidth="3" />
        <rect x="58" y="58" width="68" height="10" rx="3" fill={A.woodDark} />
        <rect x="64" y="68" width="56" height="196" fill={A.paper} />
        <rect x="70" y="76" width="44" height="180" fill="#ece0c4" />
        <text x="92" y="114" textAnchor="middle" style={jp(26, { fill: A.ink })}>
          一
        </text>
        <text x="92" y="150" textAnchor="middle" style={jp(26, { fill: A.ink })}>
          期
        </text>
        <text x="92" y="186" textAnchor="middle" style={jp(26, { fill: A.ink })}>
          一
        </text>
        <text x="92" y="222" textAnchor="middle" style={jp(26, { fill: A.ink })}>
          会
        </text>
        <rect x="98" y="236" width="12" height="12" fill={A.torii} />
        <rect x="58" y="264" width="68" height="10" rx="3" fill={A.woodDark} />
      </g>
      <rect y="344" width="800" height="136" fill="#33283f" />
      <ellipse cx="410" cy="446" rx="270" ry="14" fill="#000" opacity=".25" />
      <path d="M440 344 H780 L720 480 H330Z" fill={A.gold} opacity=".07" />
      <rect x="196" y="388" width="14" height="62" fill="#5b3a2c" />
      <rect x="610" y="388" width="14" height="62" fill="#5b3a2c" />
      <rect x="170" y="360" width="480" height="30" rx="4" fill="#5b3a2c" />
      <rect x="170" y="344" width="480" height="18" rx="4" fill={A.wood} />
      <rect x="172" y="344" width="476" height="4" rx="2" fill={A.woodLight} />
      <rect x="420" y="344" width="228" height="3" rx="1.5" fill={A.gold} opacity=".6" />
      <circle cx="230" cy="290" r="100" fill={ref("l")} opacity=".7" />
      <rect x="204" y="248" width="52" height="92" rx="10" fill="#ffe3a8" />
      <path d="M204 276 H256 M204 308 H256 M230 248 V340" stroke={A.woodDark} strokeWidth="3" opacity=".6" />
      <rect x="198" y="338" width="64" height="8" rx="3" fill={A.woodDark} />
      <path d="M268 322 H296 L292 344 H272Z" fill="#7a9a45" />
      <path d="M268 322 H296" stroke="#c6d98a" strokeWidth="3" />
      <Steam x={274} y={314} w={8} h={24} />
      <path d="M316 344 L346 308 H520 L552 344Z" fill={A.paper} />
      <path d="M346 308 H520" stroke="#fff6e0" strokeWidth="2" />
      <rect x="306" y="308" width="16" height="38" rx="8" fill="#e6d3ae" />
      <text x="433" y="336" textAnchor="middle" style={jp(24, { fill: A.ink })}>
        文法
      </text>
      <rect x="560" y="330" width="64" height="16" rx="4" fill={A.ink} />
      <ellipse cx="584" cy="335" rx="15" ry="4.5" fill="#000" />
      <path d="M572 326 L660 296" stroke="#d8b078" strokeWidth="5" strokeLinecap="round" />
      <path d="M572 326 L586 321" stroke={A.ink} strokeWidth="7" strokeLinecap="round" />
    </Svg>
  );
}

/** 読 Đọc: phố đêm với đèn lồng và biển hiệu có chữ. */
export function NightStreet() {
  const { id, ref } = useUid();
  const r = rng(21);
  const skyline = Array.from({ length: 9 }, (_, i) => ({ x: i * 92 - 10, w: 56 + Math.round(r() * 34), h: 70 + Math.round(r() * 90) }));
  const wins = Array.from({ length: 18 }, () => ({ x: Math.round(r() * 780), y: 260 + Math.round(r() * 80) }));
  const books = ["#1b6e66", "#d13b2e", "#ffd84a", "#5b5190", "#f3e6cf", "#c8607a"];
  const lamps = [
    [250, 70],
    [330, 92],
    [410, 104],
    [490, 96],
    [570, 78],
    [650, 60],
  ];
  return (
    <Svg>
      <defs>
        <Grad id={id("s")} stops={[[0, "#0f1438"], [0.5, "#2f2a66"], [0.85, "#8a4a7a"]]} />
        <Glow id={id("l")} color="#ff8a5c" />
        <Grad id={id("w")} stops={[[0, "#ffd27a"], [1, "#f39a6b"]]} />
      </defs>
      <rect width="800" height="480" fill={ref("s")} />
      <g fill="#fff8e0" opacity=".8">
        {Array.from({ length: 16 }, (_, i) => (
          <circle key={i} className="art-twinkle" style={delay(-i * 0.4)} cx={Math.round(r() * 800)} cy={Math.round(10 + r() * 150)} r={(0.8 + r()).toFixed(1)} />
        ))}
      </g>
      <circle cx="120" cy="90" r="60" fill={A.sunPale} opacity=".12" />
      <circle cx="120" cy="90" r="22" fill={A.sunPale} />
      <g fill="#3a3478">
        <rect x="297" y="140" width="6" height="40" />
        <rect x="288" y="178" width="24" height="90" />
        {[180, 208, 236].map((y, i) => {
          const w = 24 + i * 7;
          return <path key={y} d={`M${300 - w} ${y + 4} Q300 ${y - 12} ${300 + w} ${y + 4} L${300 + w - 8} ${y + 8} H${300 - w + 8}Z`} />;
        })}
      </g>
      <g fill="#241f4a">
        {skyline.map((b, i) => (
          <rect key={i} x={b.x} y={340 - b.h} width={b.w} height={b.h + 70} />
        ))}
      </g>
      <g fill={A.gold} opacity=".75">
        {wins.map((w, i) => (
          <rect key={i} x={w.x} y={w.y} width="9" height="6" />
        ))}
      </g>
      <rect x="470" y="118" width="330" height="290" fill="#1d1a3c" />
      <rect x="476" y="124" width="318" height="8" fill="#2f2a66" />
      <rect x="700" y="130" width="42" height="128" rx="4" fill={A.paper} stroke={A.toriiLight} strokeWidth="4" />
      <text x="721" y="176" textAnchor="middle" style={jp(34, { fill: A.ink })}>
        本
      </text>
      <text x="721" y="222" textAnchor="middle" style={jp(34, { fill: A.ink })}>
        屋
      </text>
      <rect x="500" y="148" width="150" height="44" rx="6" fill="#1b6e66" stroke="#ffffff" strokeWidth="3" />
      <text x="575" y="180" textAnchor="middle" style={sans(26, { fill: "#fff" })}>
        営業中
      </text>
      <path d="M492 224 H700 L688 246 H504Z" fill={A.toriiLight} />
      <rect x="504" y="246" width="184" height="150" fill={ref("w")} />
      {Array.from({ length: 18 }, (_, i) => {
        const h = 34 + (i % 3) * 6;
        const base = i < 9 ? 316 : 376;
        return <rect key={i} x={512 + (i % 9) * 19} y={base - h} width="13" height={h} fill={books[i % 6]} />;
      })}
      <path d="M504 318 H688 M504 378 H688" stroke={A.woodDark} strokeWidth="5" />
      <rect y="400" width="800" height="80" fill="#171433" />
      <rect x="506" y="404" width="180" height="70" fill="#ffb26b" opacity=".12" />
      <g className="art-shimmer" fill={A.toriiLight} opacity=".35">
        {lamps.map(([x], i) => (
          <rect key={i} x={x - 6} y={416 + (i % 2) * 14} width="12" height="34" rx="6" />
        ))}
      </g>
      <path d="M0 400 H800" stroke="#3b3576" strokeWidth="3" />
      <path d="M200 74 Q 420 132 700 54" stroke={A.ink} strokeWidth="3" fill="none" />
      {lamps.map(([x, y], i) => (
        <g key={i} className="art-sway" style={delay(-i * 0.7)}>
          <circle cx={x} cy={y + 24} r="42" fill={ref("l")} opacity=".7" />
          <rect x={x - 8} y={y} width="16" height="5" fill={A.ink} />
          <ellipse cx={x} cy={y + 26} rx="16" ry="21" fill={A.toriiLight} />
          <path d={`M${x - 12} ${y + 17} H${x + 12} M${x - 15} ${y + 26} H${x + 15} M${x - 12} ${y + 35} H${x + 12}`} stroke={A.toriiDark} strokeWidth="2" />
          <rect x={x - 8} y={y + 45} width="16" height="5" fill={A.ink} />
          {i === 2 ? (
            <text x={x} y={y + 33} textAnchor="middle" style={jp(18, { fill: "#fff" })}>
              祭
            </text>
          ) : null}
        </g>
      ))}
    </Svg>
  );
}

/** 聞 Nghe: sân ga lúc chiều, tàu điện lướt vào ga, biển tên ga và loa phát thanh. */
export function Platform() {
  const { id, ref } = useUid();
  return (
    <Svg>
      <defs>
        <Grad id={id("s")} stops={[[0, "#2f2a66"], [0.5, "#c8607a"], [0.85, "#f39a6b"]]} />
        <Grad id={id("p")} stops={[[0, "#4a4585"], [1, "#2a2347"]]} />
      </defs>
      <rect width="800" height="480" fill={ref("s")} />
      <Stars n={14} seed={9} box={[0, 50, 330, 200]} />
      <circle cx="170" cy="230" r="80" fill={A.sun} opacity=".15" />
      <circle cx="170" cy="230" r="36" fill={A.sun} opacity=".9" />
      <Birds x={80} y={120} n={3} color="#3b2f5e" />
      <path d="M0 176 Q 160 192 330 176 M0 186 Q 160 202 330 186" stroke={A.ink} strokeWidth="1.5" fill="none" opacity=".6" />
      <path d="M40 170 V292 M32 178 H48" stroke={A.ink} strokeWidth="5" />
      <path d="M0 292 H40 V262 H90 V280 H130 V246 H190 V288 H260 V256 H330 V284 H800 V360 H0Z" fill="#3a2f5e" />
      <rect width="800" height="42" fill={A.ink} />
      <rect x="330" y="42" width="14" height="320" fill={A.ink2} />
      <rect x="700" y="42" width="14" height="320" fill={A.ink2} />
      <path d="M390 42 V88 M570 42 V88" stroke={A.violetLight} strokeWidth="3" />
      <rect x="360" y="88" width="240" height="70" rx="6" fill="#1f2d6a" stroke="#fff" strokeWidth="3" />
      <text x="480" y="130" textAnchor="middle" style={sans(36, { fill: "#fff" })}>
        さくら
      </text>
      <text x="480" y="149" textAnchor="middle" style={sans(13, { fill: "#cfd6ff", fontWeight: 600 })}>
        Sakura
      </text>
      <path d="M646 56 L684 46 V84 L646 74Z" fill="#cfc8e0" />
      <rect x="636" y="52" width="10" height="26" rx="3" fill="#8f89b0" />
      <g fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round">
        <path className="art-sound" d="M626 56 Q 614 65 626 74" />
        <path className="art-sound" style={delay(0.3)} d="M612 48 Q 594 65 612 82" />
        <path className="art-sound" style={delay(0.6)} d="M598 40 Q 574 65 598 90" />
      </g>
      <g className="art-train">
        <rect x="150" y="190" width="680" height="158" rx="20" fill="#e9e4f2" />
        <rect x="150" y="282" width="680" height="30" fill="#1b6e66" />
        <rect x="150" y="190" width="680" height="12" rx="6" fill="#bdb6d4" />
        <rect x="170" y="190" width="640" height="3" rx="1.5" fill={A.sunPale} opacity=".9" />
        <rect x="150" y="312" width="680" height="5" fill={A.gold} opacity=".7" />
        {[0, 1, 2, 3, 4].map((i) => (
          <rect key={i} x={186 + i * 124} y="214" width="84" height="56" rx="8" fill={A.gold} />
        ))}
        {[0, 1, 2, 3].map((i) => (
          <path key={i} d={`M${296 + i * 124} 202 V348`} stroke="#bdb6d4" strokeWidth="3" />
        ))}
        <rect x="150" y="348" width="680" height="12" fill={A.ink} />
        {[240, 470, 700].map((x) => (
          <circle key={x} cx={x} cy="360" r="13" fill="#2a2347" />
        ))}
      </g>
      <rect y="362" width="800" height="118" fill={ref("p")} />
      <g transform="translate(270 300)">
        <rect x="-3" y="0" width="6" height="62" fill={A.ink2} />
        <rect x="-26" y="-24" width="52" height="26" rx="4" fill={A.ink} />
        <circle cx="0" cy="-11" r="9" fill={A.snow} />
        <path d="M0 -11 V-17 M0 -11 H5" stroke={A.ink} strokeWidth="2" />
      </g>
      <rect y="362" width="800" height="8" fill="#6f68a6" />
      <rect y="402" width="800" height="12" fill={A.sun} />
      <path d="M0 408 H800" stroke="#c99a00" strokeWidth="3" strokeDasharray="14 8" />
      <path d="M0 444 H800 M120 414 V480 M340 414 V480 M560 414 V480 M780 414 V480" stroke={A.ink} strokeWidth="2" opacity=".35" />
    </Svg>
  );
}

/** 話 Nói: quầy ramen có rèm noren, bát ramen bốc khói. */
export function RamenCounter() {
  const { id, ref } = useUid();
  const chars = ["ら", "", "め", "ん"];
  return (
    <Svg>
      <defs>
        <Grad id={id("w")} stops={[[0, "#3a1f2b"], [1, "#6b2f35"]]} />
        <Glow id={id("l")} color="#ffb26b" />
      </defs>
      <rect width="800" height="480" fill={ref("w")} />
      <circle cx="600" cy="170" r="260" fill={ref("l")} opacity=".5" />
      <rect x="40" y="250" width="220" height="8" fill={A.woodLight} />
      <rect x="40" y="190" width="220" height="8" fill={A.woodLight} />
      {[52, 80, 104, 136, 170, 200, 228].map((x, i) => (
        <rect key={x} x={x} y={i % 2 ? 160 : 150} width={i % 3 ? 16 : 22} height={i % 2 ? 30 : 40} rx="5" fill={["#2f7a52", "#8f2219", "#e8a64a", "#3b3b72"][i % 4]} />
      ))}
      {[60, 96, 132, 168, 204].map((x) => (
        <g key={x}>
          <path d={`M${x} 232 H${x + 20} L${x + 16} 250 H${x + 4}Z`} fill="#f3eef9" />
          <path d={`M${x + 1} 237 H${x + 19}`} stroke="#c7352a" strokeWidth="3" />
        </g>
      ))}
      <Lantern x={180} y={56} s={1.3} glow={ref("l")} />
      <g fill={A.paper}>
        <rect x="300" y="190" width="62" height="86" rx="4" />
        <rect x="376" y="190" width="62" height="86" rx="4" />
      </g>
      <text x="331" y="226" textAnchor="middle" style={jp(20, { fill: A.ink })}>
        みそ
      </text>
      <text x="407" y="226" textAnchor="middle" style={jp(13, { fill: A.ink })}>
        しょうゆ
      </text>
      <path d="M331 238 V266 M407 238 V266" stroke={A.toriiLight} strokeWidth="4" />
      <rect x="250" y="62" width="520" height="8" rx="4" fill={A.woodLight} />
      {chars.map((c, i) => {
        const x = 262 + i * 126;
        return (
          <g key={i}>
            <path d={`M${x} 70 H${x + 120} V148 L${x + 110} 152 V140 H${x + 10} V152 L${x} 148Z`} fill={i % 2 ? "#a32a22" : A.toriiDark} />
            {c ? (
              <text x={x + 60} y="116" textAnchor="middle" style={jp(34, { fill: "#fff" })}>
                {c}
              </text>
            ) : (
              <rect x={x + 57} y="84" width="6" height="42" rx="3" fill="#fff" />
            )}
          </g>
        );
      })}
      <rect y="334" width="800" height="22" fill={A.wood} />
      <rect y="334" width="800" height="5" fill={A.woodLight} />
      <rect y="356" width="800" height="124" fill={A.woodDark} />
      <path d="M0 400 H800" stroke="#000" opacity=".25" strokeWidth="3" />
      <ellipse cx="560" cy="338" rx="96" ry="12" fill="#000" opacity=".3" />
      <path d="M468 296 H652 C 648 340 612 350 560 350 C 508 350 472 340 468 296Z" fill="#f3eef9" />
      <path d="M612 304 C 608 332 590 342 566 346" stroke="#fff" strokeWidth="4" fill="none" opacity=".8" />
      <path d="M470 308 H650" stroke={A.torii} strokeWidth="6" />
      <ellipse cx="560" cy="296" rx="92" ry="17" fill="#e8a64a" />
      <path d="M486 296 q 20 -9 40 0 t 40 0 t 40 0 t 20 0" stroke="#f6d38a" strokeWidth="4" fill="none" />
      <circle cx="530" cy="292" r="15" fill="#fff" />
      <path d="M530 285 q 7 3 0 7 t 0 6" stroke="#e07a8f" strokeWidth="3" fill="none" />
      <ellipse cx="590" cy="290" rx="16" ry="11" fill="#fff" />
      <circle cx="590" cy="290" r="6" fill={A.sun} />
      <rect x="610" y="278" width="9" height="30" rx="2" fill="#23352d" transform="rotate(12 614 293)" />
      <g fill="#6aa84f">
        <circle cx="556" cy="298" r="3" />
        <circle cx="566" cy="294" r="3" />
        <circle cx="548" cy="293" r="3" />
      </g>
      <path d="M600 262 L668 300 M612 258 L676 292" stroke="#d8b078" strokeWidth="4" strokeLinecap="round" />
      <Steam x={530} y={264} />
      <ellipse cx="380" cy="340" rx="22" ry="4" fill="#000" opacity=".3" />
      <path d="M362 312 H398 L394 336 H366Z" fill={A.paper} />
      <ellipse cx="380" cy="312" rx="18" ry="4" fill="#7a9a45" />
      <Steam x={372} y={304} w={8} h={26} />
    </Svg>
  );
}

/** 会 Kaiwa: phòng tatami, bàn thấp, hai tách trà và hai đệm ngồi, hai bóng thoại. */
export function TatamiTalk() {
  const { id, ref } = useUid();
  return (
    <Svg>
      <defs>
        <Grad id={id("w")} stops={[[0, "#2b2347"], [1, "#4a3a62"]]} />
        <Grad id={id("s")} stops={[[0, "#141633"], [1, "#3b3b72"]]} />
        <Glow id={id("m")} color={A.sunPale} />
      </defs>
      <rect width="800" height="480" fill={ref("w")} />
      <circle cx="580" cy="150" r="94" fill={A.woodDark} />
      <circle cx="580" cy="150" r="82" fill={ref("s")} />
      <g fill="#fff8e0">
        {[[530, 110], [552, 84], [640, 190], [520, 180], [600, 210]].map(([x, y]) => (
          <circle key={x} className="art-twinkle" cx={x} cy={y} r="1.6" />
        ))}
      </g>
      <circle cx="610" cy="124" r="70" fill={ref("m")} opacity=".5" />
      <circle cx="610" cy="124" r="22" fill={A.sunPale} />
      <path d="M540 232 C 546 190 552 150 548 100 M562 232 C 566 200 576 170 572 120" stroke="#1b4a3a" strokeWidth="8" fill="none" strokeLinecap="round" />
      <path d="M548 126 q -22 -6 -34 6 M572 150 q 24 -6 36 6 M548 168 q -22 -4 -32 8" stroke="#2f7a52" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M486 150 H674 M580 56 V244" stroke={A.woodDark} strokeWidth="5" />
      <rect x="200" y="40" width="190" height="260" fill="#3a2d52" />
      <rect x="200" y="290" width="190" height="10" fill={A.woodDark} />
      <path d="M264 44 V60" stroke={A.woodDark} strokeWidth="3" />
      <rect x="236" y="60" width="56" height="8" rx="3" fill={A.woodDark} />
      <rect x="240" y="68" width="48" height="170" fill={A.paper} />
      <text x="264" y="140" textAnchor="middle" style={jp(40, { fill: A.ink })}>
        和
      </text>
      <circle cx="264" cy="190" r="16" fill={A.torii} opacity=".85" />
      <rect x="236" y="238" width="56" height="8" rx="3" fill={A.woodDark} />
      <g transform="translate(-128 0)">
      <path d="M346 290 Q 344 268 352 262 H368 Q 376 268 374 290Z" fill="#1f201d" />
      <path d="M358 262 C 352 230 340 214 326 200 M360 262 C 366 236 380 222 392 214" stroke={A.trunk} strokeWidth="3" fill="none" />
      <g fill={A.blossom[1]}>
        <circle cx="326" cy="200" r="6" />
        <circle cx="336" cy="212" r="5" />
        <circle cx="392" cy="214" r="6" />
        <circle cx="380" cy="222" r="4" />
      </g>
      </g>
      <rect y="300" width="800" height="180" fill="#6b7a4a" />
      <rect y="300" width="800" height="8" fill={A.woodDark} />
      <path d="M0 380 H800 M400 308 V480 M130 308 L60 480 M670 308 L740 480" stroke="#4d5a35" strokeWidth="4" />
      <ellipse cx="480" cy="418" rx="250" ry="16" fill="#000" opacity=".22" />
      <rect x="280" y="368" width="120" height="34" rx="14" fill={A.toriiLight} />
      <rect x="560" y="368" width="120" height="34" rx="14" fill="#1b6e66" />
      <path d="M296 380 H384 M576 380 H664" stroke="#fff" strokeWidth="2" opacity=".35" />
      <rect x="318" y="352" width="324" height="14" rx="4" fill="#3a2018" />
      <rect x="322" y="352" width="316" height="4" rx="2" fill="#6b3a2a" />
      <rect x="336" y="366" width="12" height="36" fill="#2a1410" />
      <rect x="612" y="366" width="12" height="36" fill="#2a1410" />
      {[380, 580].map((x) => (
        <g key={x}>
          <path d={`M${x - 20} 322 H${x + 20} L${x + 16} 352 H${x - 16}Z`} fill={A.snow} />
          <ellipse cx={x} cy="322" rx="20" ry="5" fill="#8fb35a" />
          <Steam x={x - 10} y={314} w={10} h={26} />
        </g>
      ))}
      <path d="M452 352 V332 H476 V352Z" fill="#2f2a66" />
      <path d="M476 338 q 14 0 14 8 t -14 6 M452 336 l -10 -6" stroke="#2f2a66" strokeWidth="4" fill="none" />
      <g fill="#fff">
        <rect x="300" y="236" width="96" height="44" rx="14" />
        <path d="M322 280 l 8 16 l 12 -16Z" />
      </g>
      <text x="348" y="267" textAnchor="middle" style={jp(26, { fill: A.ink })}>
        はい
      </text>
      <g fill="#ffe3a8">
        <rect x="620" y="206" width="96" height="44" rx="14" />
        <path d="M672 250 l 8 16 l 12 -16Z" />
      </g>
      <text x="668" y="237" textAnchor="middle" style={jp(26, { fill: A.ink })}>
        ええ
      </text>
    </Svg>
  );
}

/** あ Kana: bảng đen lớp học, chữ あ viết phấn, khay phấn và cánh hoa bay qua cửa sổ. */
export function Blackboard() {
  const { id, ref } = useUid();
  return (
    <Svg>
      <defs>
        <Grad id={id("w")} stops={[[0, "#3b2f5e"], [1, "#5a3f86"]]} />
        <Grad id={id("b")} stops={[[0, "#1f4a45"], [1, "#16332f"]]} />
        <Grad id={id("s")} stops={[[0, "#8a62a0"], [1, "#ffb98a"]]} />
      </defs>
      <rect width="800" height="480" fill={ref("w")} />
      <rect x="40" y="70" width="190" height="240" fill={ref("s")} stroke={A.woodDark} strokeWidth="10" />
      <Stars n={8} seed={14} box={[48, 78, 222, 180]} />
      <path d="M46 300 H226 L330 400 H120Z" fill={A.sunPale} opacity=".1" />
      <path d="M135 70 V310 M40 190 H230" stroke={A.woodDark} strokeWidth="6" />
      <Blossoms cx={90} cy={120} rx={60} ry={34} seed={3} n={[5, 8, 6]} k={0.9} />
      <rect x="290" y="50" width="490" height="290" rx="8" fill={A.wood} />
      <rect x="302" y="62" width="466" height="266" rx="4" fill={ref("b")} />
      <path d="M312 300 Q 420 290 520 300 T 740 296" stroke="#fff" strokeWidth="14" opacity=".05" fill="none" />
      <text x="545" y="258" textAnchor="middle" style={jp(200, { fill: A.snow, fontWeight: 600 })}>
        あ
      </text>
      <text x="708" y="130" textAnchor="middle" style={jp(30, { fill: "#cfe9e0", fontWeight: 600 })}>
        いうえお
      </text>
      <text x="708" y="180" textAnchor="middle" style={jp(30, { fill: "#cfe9e0", fontWeight: 600 })}>
        アイウエオ
      </text>
      <path d="M650 208 H760 M650 228 H730" stroke="#cfe9e0" strokeWidth="3" opacity=".4" strokeDasharray="3 8" />
      <rect x="282" y="334" width="506" height="14" rx="3" fill={A.woodLight} />
      <rect x="320" y="322" width="38" height="12" rx="2" fill="#fff" />
      <rect x="372" y="326" width="26" height="8" rx="2" fill={A.petal[1]} />
      <rect x="640" y="318" width="64" height="16" rx="3" fill={A.ink} />
      <rect y="400" width="800" height="80" fill="#4a3a62" />
      <path d="M0 440 H800" stroke="#000" opacity=".2" strokeWidth="3" />
      <g fill="#2a2347">
        <rect x="360" y="420" width="180" height="16" rx="3" />
        <rect x="372" y="436" width="10" height="44" />
        <rect x="518" y="436" width="10" height="44" />
        <rect x="600" y="410" width="200" height="16" rx="3" />
        <rect x="612" y="426" width="10" height="54" />
      </g>
      <path d="M362 420 H538 M602 410 H798" stroke={A.woodLight} strokeWidth="2" opacity=".5" />
      <g transform="translate(250 24)">
        <circle r="17" fill={A.snow} stroke={A.woodDark} strokeWidth="4" />
        <path d="M0 0 V-10 M0 0 H7" stroke={A.ink} strokeWidth="2.5" strokeLinecap="round" />
      </g>
      <Petals n={8} seed={13} box={[40, 70, 330, 140]} fall={230} />
    </Svg>
  );
}

/** 問 Kiểm tra: đền với giá treo thẻ ema, cổng torii và đèn đá. */
export function ShrineEma() {
  const { id, ref } = useUid();
  const row1 = [510, 566, 622, 678, 734];
  const row2 = [538, 594, 650, 706];
  const ema = (x: number, y: number, k: number) => (
    <g key={`${x}-${y}`} className="art-sway" style={delay(-k * 0.6)}>
      <path d={`M${x} ${y - 6} V${y}`} stroke={A.toriiLight} strokeWidth="2" />
      <path d={`M${x} ${y} l 20 12 v 48 h -40 v -48Z`} fill="#d6a86a" stroke={A.wood} strokeWidth="2" />
    </g>
  );
  return (
    <Svg>
      <defs>
        <Grad id={id("s")} stops={[[0, "#1c2350"], [0.4, "#5a3f86"], [0.72, "#c8607a"], [0.92, "#f39a6b"]]} />
        <Grad id={id("g")} stops={[[0, "#2a2347"], [1, "#141633"]]} />
        <Glow id={id("l")} color={A.sun} />
      </defs>
      <rect width="800" height="480" fill={ref("s")} />
      <Stars n={18} seed={19} box={[0, 10, 800, 160]} />
      <Birds x={260} y={110} n={3} color={A.ink} />
      <g fill="#2c2a5e">
        <rect x="58" y="214" width="6" height="96" />
        <path d="M30 230 H92 L61 212Z M34 256 H88 L61 238Z M38 282 H84 L61 264Z M42 306 H80 L61 290Z" />
      </g>
      <circle cx="210" cy="330" r="130" fill={ref("l")} opacity=".7" />
      <circle cx="210" cy="332" r="34" fill={A.sun} />
      <path d="M0 340 L80 300 L170 330 L280 286 L400 332 L800 318 V380 H0Z" fill="#3b3b72" />
      <rect y="352" width="800" height="128" fill={ref("g")} />
      <path d="M320 480 L372 352 H438 L520 480Z" fill="#4a4585" opacity=".7" />
      <Torii x={210} base={372} h={170} />
      <path d="M150 226 Q 210 236 296 224" stroke={A.sunPale} strokeWidth="2.5" fill="none" opacity=".7" />
      {[330, 470].map((x) => (
        <g key={x} fill="#4a4060">
          <rect x={x - 6} y="400" width="12" height="34" />
          <rect x={x - 14} y="384" width="28" height="18" />
          <rect x={x - 8} y="388" width="16" height="10" fill={A.gold} opacity=".8" />
          <path d={`M${x - 20} 386 L${x} 372 L${x + 20} 386Z`} />
        </g>
      ))}
      <g transform="translate(414 300)">
        <circle cx="0" cy="22" r="54" fill={ref("l")} opacity=".8" />
        <rect x="-7" y="42" width="14" height="40" fill="#2b2433" />
        <rect x="-24" y="36" width="48" height="8" fill="#2b2433" />
        <rect x="-16" y="8" width="32" height="28" fill={A.sun} />
        <path d="M-34 10 L0 -14 L34 10Z" fill="#2b2433" />
      </g>
      <path d="M470 150 L630 96 L790 150Z" fill={A.ink} />
      <path d="M470 150 H790" stroke={A.toriiLight} strokeWidth="6" />
      <rect x="492" y="150" width="12" height="214" fill="#3a2a2e" />
      <rect x="764" y="150" width="12" height="214" fill="#3a2a2e" />
      <rect x="492" y="182" width="284" height="8" fill={A.wood} />
      <rect x="492" y="268" width="284" height="8" fill={A.wood} />
      {row1.map((x, i) => ema(x, 190, i))}
      {row2.map((x, i) => ema(x, 276, i + 3))}
      <text x="510" y="224" textAnchor="middle" style={jp(15, { fill: A.toriiDark })}>
        合
      </text>
      <text x="510" y="242" textAnchor="middle" style={jp(15, { fill: A.toriiDark })}>
        格
      </text>
      <circle cx="566" cy="232" r="11" fill={A.toriiLight} />
      <path d="M612 222 h20 M610 232 h24 M614 242 h16 M668 222 h20 M668 232 h24 M672 242 h14 M724 222 h20 M724 232 h22" stroke={A.woodDark} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M528 310 h20 M526 320 h24 M584 310 h20 M586 320 h18 M640 310 h20 M640 320 h22 M696 312 h20" stroke={A.woodDark} strokeWidth="2.5" strokeLinecap="round" />
      <Petals n={8} seed={17} box={[300, 40, 800, 150]} fall={190} />
    </Svg>
  );
}
