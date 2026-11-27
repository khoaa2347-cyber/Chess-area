import React, { useMemo, useState } from 'react';
import { BookOpen, Search, X } from 'lucide-react';
import { CHESS_RULEBOOK, type RuleCategory } from '../chess/rulebook';

interface RulebookModalProps {
  open: boolean;
  onClose: () => void;
  canPickRuleNumber?: boolean;
  onSelectRuleNumber?: (ruleNum: number) => void;
}

export const RulebookModal: React.FC<RulebookModalProps> = ({
  open,
  onClose,
  canPickRuleNumber = false,
  onSelectRuleNumber,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | RuleCategory>('all');

  const filteredRules = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CHESS_RULEBOOK.filter((rule) => {
      if (category !== 'all' && rule.category !== category) return false;
      if (!q) return true;
      return (
        String(rule.number) === q ||
        `#${rule.number}`.includes(q) ||
        rule.title.toLowerCase().includes(q) ||
        rule.summary.toLowerCase().includes(q) ||
        rule.watchOut.toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cuốn Sách Luật Cờ Vua"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4"
    >
      <div
        data-testid="rulebook-modal"
        className="animate-pop-in flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-amber-400/25 bg-[#242220] text-[#F5F2EB] shadow-2xl"
      >
        {/* Pocket-book Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#2C2823] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/18 text-amber-300">
              <BookOpen className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#FAF8F4]">
                Sách Luật &amp; Cách Chơi Cờ Vua
              </h2>
              <p className="text-[11px] text-[#B8B2A6]">
                Đánh số từ #1 đến #18 để đối chiếu khi bắt bài gian lận
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng Sách Luật"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#1E1C1A] text-[#D6D1C7] transition hover:bg-[#34312D]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search & Category Tabs */}
        <div className="flex flex-col gap-2.5 border-b border-white/8 bg-[#1F1D1B] px-4 py-3 sm:px-5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8E887E]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm theo số luật (vd: 7) hoặc tên quân (Xe, Mã, Tốt...)"
              className="h-9 w-full rounded-lg border border-white/12 bg-[#161513] pr-3 pl-9 text-xs text-[#FAF8F4] placeholder-[#7B756C] focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Nhóm luật cờ">
            {([
              ['all', 'Tất cả (18)'],
              ['pieces', 'Di chuyển quân'],
              ['special', 'Luật đặc biệt'],
              ['violations', 'Lỗi & Gian lận'],
            ] as const).map(([cat, label]) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`min-h-[30px] rounded-md px-2.5 text-xs font-semibold transition whitespace-nowrap ${
                  category === cat
                    ? 'bg-amber-500/25 text-amber-200 border border-amber-400/40'
                    : 'bg-[#282522] text-[#A8A298] hover:text-[#FAF8F4]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Numbered Rules List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5">
          {filteredRules.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#8E887E]">
              Không tìm thấy điều luật phù hợp. Thử xóa từ khóa tìm kiếm nhé!
            </p>
          ) : (
            filteredRules.map((rule) => (
              <div
                key={rule.number}
                data-rule-number={rule.number}
                className="rounded-lg border border-white/8 bg-[#1A1917] p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono-nums text-sm font-extrabold text-amber-300">
                      #{rule.number}
                    </span>
                    <h3 className="font-display text-sm font-bold text-[#FAF8F4]">{rule.title}</h3>
                  </div>

                  {canPickRuleNumber && onSelectRuleNumber && (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectRuleNumber(rule.number);
                        onClose();
                      }}
                      className="shrink-0 rounded bg-[#81B64C]/20 px-2 py-1 font-mono-nums text-[11px] font-bold text-[#9ED466] transition hover:bg-[#81B64C]/35 whitespace-nowrap"
                    >
                      Chọn #{rule.number}
                    </button>
                  )}
                </div>

                <p className="mt-1 text-xs leading-relaxed text-[#D6D1C7]">{rule.summary}</p>
                <p className="mt-1.5 text-[11px] leading-relaxed text-amber-200/85">
                  {rule.watchOut}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
