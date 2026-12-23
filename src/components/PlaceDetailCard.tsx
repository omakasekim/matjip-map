import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  MapPin,
  Copy,
  Check,
  Heart,
  ExternalLink,
  UtensilsCrossed,
  Share2,
  Navigation,
  Award,
  Link as LinkIcon,
  TriangleAlert,
} from 'lucide-react';
import { Place, getCategoryMeta } from '../types';
import {
  COORD_ADDRESS,
  DATA_ADDED,
  formatNotes,
  formatPlaceDiscordLine,
  formatPrice,
  getCountryLabel,
  getGoogleMapUrl,
  getKakaoMapUrl,
  getNaverMapUrl,
  getTabelogUrl,
} from '../utils/format';

interface PlaceDetailCardProps {
  place: Place;
  isFavorite: boolean;
  distanceKm: number | null;
  onToggleFavorite: (id: number) => void;
  /** Another entry that may be this very place. */
  samePlace?: Place;
  onSelectPlace: (place: Place) => void;
  onClose: () => void;
}

export const PlaceDetailCard: React.FC<PlaceDetailCardProps> = ({
  place,
  isFavorite,
  distanceKm,
  onToggleFavorite,
  samePlace,
  onSelectPlace,
  onClose,
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [copiedAddr, setCopiedAddr] = useState(false);
  const [copiedDiscord, setCopiedDiscord] = useState(false);
  const meta = getCategoryMeta(place.mc);
  const menus = place.m ?? [];
  const totalMenus = place.mt ?? menus.length;

  const copyText = async (text: string, setter: (v: boolean) => void) => {
    try {
      await navigator.clipboard.writeText(text);
      setter(true);
      setTimeout(() => setter(false), 1600);
      setCopyFailed(false);
    } catch {
      setCopyFailed(true);
    }
  };

  useEffect(() => {
    cardRef.current?.focus({ preventScroll: true });
    setCopyFailed(false);
  }, [place.i]);

  const notes = formatNotes(place);
  const link = `${window.location.origin}${window.location.pathname}?place=${place.i}`;

  return (
    <div
      ref={cardRef}
      role="dialog"
      aria-label={place.n}
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
      className="absolute bottom-4 right-4 left-4 md:left-auto md:w-[410px] z-[1000] bg-slate-900/95 backdrop-blur-xl border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden text-slate-100 outline-none"
    >
      <div className="h-1.5 w-full" style={{ backgroundColor: meta.color }} />

      <div className="p-4 max-h-[60dvh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-200 border border-slate-700">
                {getCountryLabel(place.co)}
              </span>
              <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${meta.badge}`}>
                <span>{meta.emoji}</span>
                <span>{place.c}</span>
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800/80 text-slate-300 border border-slate-700/80">
                {place.sr}
              </span>
              {distanceKm !== null && (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 font-semibold">
                  {distanceKm < 1 ? `${Math.round(distanceKm * 1000)}m` : `${distanceKm.toFixed(1)}km`}
                </span>
              )}
            </div>
            <h2 className="text-xl font-bold text-white tracking-tight leading-snug">{place.n}</h2>
            {place.an && <p className="text-xs text-slate-400 mt-0.5">{place.an.join(' · ')}</p>}
            {place.b && (
              <div className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30">
                <Award className="w-3.5 h-3.5" />
                <span>{place.b}</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => onToggleFavorite(place.i)}
              title={isFavorite ? '즐겨찾기 해제' : '즐겨찾기 저장'}
              aria-pressed={isFavorite}
              className={`p-2 rounded-xl border transition ${
                isFavorite
                  ? 'bg-rose-500/20 border-rose-500/40 text-rose-400'
                  : 'bg-slate-800/80 border-slate-700 text-slate-400 hover:text-rose-400'
              }`}
            >
              <Heart className="w-4 h-4" fill={isFavorite ? 'currentColor' : 'none'} />
            </button>
            <button
              onClick={() => copyText(link, setCopiedLink)}
              title="이 식당 링크 복사"
              aria-label={copiedLink ? '링크 복사됨' : '이 식당 링크 복사'}
              className="p-2 rounded-xl bg-slate-800/80 border border-slate-700 text-slate-400 hover:text-white transition"
            >
              {copiedLink ? <Check className="w-4 h-4 text-emerald-400" /> : <LinkIcon className="w-4 h-4" />}
            </button>
            <button
              onClick={onClose}
              title="닫기"
              className="p-2 rounded-xl bg-slate-800/80 border border-slate-700 text-slate-400 hover:text-white transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Address */}
        <div className="mt-3 flex items-start justify-between gap-2 bg-slate-950/70 border border-slate-800 rounded-xl p-2.5">
          <div className="flex items-start gap-2 text-sm text-slate-300 min-w-0">
            <MapPin className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
            <span className="break-words">{place.a}</span>
          </div>
          <button
            onClick={() => copyText(place.a, setCopiedAddr)}
            className="shrink-0 inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
          >
            {copiedAddr ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedAddr ? '복사됨' : '복사'}</span>
          </button>
        </div>

        {(notes || COORD_ADDRESS.test(place.a)) && (
          <p className="mt-2 flex items-start gap-1.5 text-xs text-amber-200">
            <TriangleAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              {notes || '주소 없이 좌표만 등록된 곳입니다. 지역 이름은 좌표로 추정했습니다.'}
              {samePlace && (
                <button onClick={() => onSelectPlace(samePlace)} className="ml-1 underline hover:text-white">
                  {samePlace.n} 보기
                </button>
              )}
            </span>
          </p>
        )}
        {copyFailed && (
          <p role="alert" className="mt-2 text-xs text-rose-300 break-all">
            복사하지 못했습니다. 직접 선택해 복사해 주세요: {link}
          </p>
        )}

        {/* Country-aware Navigation links */}
        {place.co === 'KR' ? (
          <div className="mt-3 grid grid-cols-3 gap-2">
            <a
              href={getNaverMapUrl(place)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-bold bg-[#03C75A]/15 hover:bg-[#03C75A]/25 text-[#22e577] border border-[#03C75A]/30 transition"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>네이버 지도</span>
            </a>
            <a
              href={getKakaoMapUrl(place)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-bold bg-[#FEE500]/15 hover:bg-[#FEE500]/25 text-[#FEE500] border border-[#FEE500]/30 transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>카카오맵</span>
            </a>
            <a
              href={getGoogleMapUrl(place)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-bold bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 border border-blue-500/30 transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>구글 지도</span>
            </a>
          </div>
        ) : place.co === 'JP' ? (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <a
              href={getGoogleMapUrl(place)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-bold bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 border border-blue-500/30 transition"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>구글 지도 길찾기</span>
            </a>
            <a
              href={getTabelogUrl(place)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-bold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>타베로그 열기</span>
            </a>
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <a
              href={getGoogleMapUrl(place)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-bold bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 border border-blue-500/30 transition"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>구글 지도 길찾기</span>
            </a>
            <a
              href={`https://www.google.com/search?q=${encodeURIComponent(`${place.n} ${place.r}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-bold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>리뷰·사진 검색</span>
            </a>
          </div>
        )}

        {/* Menus */}
        <div className="mt-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <UtensilsCrossed className="w-3.5 h-3.5 text-amber-400" />
              <span>음식 · 주요 메뉴 {totalMenus > 0 ? `(${totalMenus}종)` : ''}</span>
            </h3>
            <button
              onClick={() => copyText(formatPlaceDiscordLine(place), setCopiedDiscord)}
              className="inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 transition"
            >
              {copiedDiscord ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{copiedDiscord ? '복사 완료!' : '디스코드 복붙'}</span>
            </button>
          </div>

          {menus.length > 0 ? (
            <div className="divide-y divide-slate-800/80 bg-slate-950/60 border border-slate-800 rounded-xl px-3">
              {menus.map((item, idx) => (
                <div key={idx} className="py-2 flex items-center justify-between gap-3 text-sm">
                  <span className="text-slate-200 truncate">{item.n}</span>
                  {item.p ? (
                    <span className="text-cyan-300 font-semibold tabular-nums shrink-0 text-xs">
                      {formatPrice(item.p)}
                    </span>
                  ) : null}
                </div>
              ))}
              {totalMenus > menus.length && (
                <div className="py-2 text-xs text-slate-500 text-center">
                  외 {totalMenus - menus.length}개 메뉴 더 있음
                </div>
              )}
            </div>
          ) : (
            <div className="text-xs text-slate-400 bg-slate-950/50 border border-slate-800 rounded-xl p-3">
              카테고리: <strong className="text-slate-200">{place.c}</strong>
              {place.b ? ` · ${place.b}` : ''}
            </div>
          )}
        </div>
        <p className="mt-2 text-[11px] text-slate-400">
          메뉴·가격·등급·평점은 {DATA_ADDED}에 등록된 자료이며 원출처의 날짜는 기록되어 있지 않습니다. 방문 전에 확인하세요.
        </p>
      </div>
    </div>
  );
};
