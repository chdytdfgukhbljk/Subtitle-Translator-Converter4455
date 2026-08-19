import React, { useState, useMemo } from 'react';
import { SubtitleItem, BilingualConfig } from '../types';
import { UILanguage, TRANSLATIONS } from '../lib/i18n';
import { wrapText, sanitizeTranslation } from '../lib/bilingualHelper';

import { 
  Search, 
  Sparkles, 
  Copy, 
  Check, 
  RotateCcw, 
  Play, 
  Pause, 
  Layers, 
  Replace, 
  Eye, 
  Edit3,
  Clock,
  Trash2,
  Plus,
  Languages,
  Sliders
} from 'lucide-react';

interface SubtitleEditorProps {
  items: SubtitleItem[];
  onItemChange: (id: number, translatedText: string) => void;
  onSourceItemChange?: (id: number, field: 'originalText' | 'startTime' | 'endTime', value: string) => void;
  onSingleLineTranslate: (id: number) => Promise<void>;
  onRetranslateModified?: () => Promise<void>;
  onVerifyQuality?: () => Promise<void>;
  isVerifyingQuality?: boolean;
  onDeleteItem: (id: number) => void;
  onAddNewLine?: () => void;
  onBatchReplace: (findText: string, replaceText: string) => void;
  onFillEmptyWithOriginal: () => void;
  onRepairCorruptedSubtitles?: () => void;
  uiLang: UILanguage;
  onOpenBilingualModal?: () => void;
  bilingualConfig?: BilingualConfig;
}

export const SubtitleEditor: React.FC<SubtitleEditorProps> = ({
  items,
  onItemChange,
  onSourceItemChange,
  onSingleLineTranslate,
  onRetranslateModified,
  onDeleteItem,
  onAddNewLine,
  onBatchReplace,
  onFillEmptyWithOriginal,
  onRepairCorruptedSubtitles,
  uiLang,
  onOpenBilingualModal,
  bilingualConfig,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'untranslated' | 'translated' | 'modified'>('all');
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [translatingLineId, setTranslatingLineId] = useState<number | null>(null);

  // Pagination state for ultra-fast performance on large files
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  // Find & Replace Modal state
  const [showFindReplace, setShowFindReplace] = useState(false);
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');

  // Row in-line preview toggle (clean by default)
  const [showRowBilingualPreview, setShowRowBilingualPreview] = useState(false);

  // Subtitle Player Simulator
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);

  const t = TRANSLATIONS[uiLang];

  // Filter items
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchSearch =
        searchQuery === '' ||
        item.originalText.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.translatedText.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.startTime.includes(searchQuery) ||
        item.id.toString() === searchQuery;

      if (!matchSearch) return false;

      if (filterMode === 'untranslated') return !item.translatedText.trim();
      if (filterMode === 'translated') return !!item.translatedText.trim();
      if (filterMode === 'modified') return !!item.sourceModified;
      return true;
    });
  }, [items, searchQuery, filterMode]);

  // Reset page number on search or filter change
  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, filterMode]);

  // Calculate total pages and slice current page items
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / (pageSize || 1)));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedItems = useMemo(() => {
    if (pageSize === 0) return filteredItems; // All
    const start = (safeCurrentPage - 1) * pageSize;
    return filteredItems.slice(start, start + pageSize);
  }, [filteredItems, safeCurrentPage, pageSize]);

  // Handle single line re-translation
  const handleSingleTranslate = async (id: number) => {
    setTranslatingLineId(id);
    try {
      await onSingleLineTranslate(id);
    } finally {
      setTranslatingLineId(null);
    }
  };

  const handleCopyLine = (id: number, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleFindReplaceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (findText.trim()) {
      onBatchReplace(findText, replaceText);
      setFindText('');
      setReplaceText('');
      setShowFindReplace(false);
    }
  };

  // Currently active subtitle line for simulator player
  const activeSimulatedItem = useMemo(() => {
    return items.find(
      (item) => currentTimeSec >= item.startSeconds && currentTimeSec <= item.endSeconds
    );
  }, [items, currentTimeSec]);

  const maxDuration = items.length > 0 ? items[items.length - 1].endSeconds : 100;

  const getSearchPlaceholder = () => {
    if (uiLang === 'en') return 'Search in original, translation, line # or time...';
    if (uiLang === 'ar') return 'البحث في النص الأصلي أو المترجم أو رقم السطر...';
    return 'جستجو در متن اصلی، ترجمه، شماره یا زمان‌بندی...';
  };

  const getFindPlaceholder = () => {
    if (uiLang === 'en') return 'Word to find...';
    if (uiLang === 'ar') return 'الكلمة المراد البحث عنها...';
    return 'کلمه مورد نظر برای یافتن...';
  };

  const getReplacePlaceholder = () => {
    if (uiLang === 'en') return 'Replacement word...';
    if (uiLang === 'ar') return 'الكلمة البديلة...';
    return 'کلمه جایگزین...';
  };

  const getNoSubtitleNotice = () => {
    if (uiLang === 'en') return 'Selected timestamp has no subtitle';
    if (uiLang === 'ar') return 'لا يوجد ترجمة للوقت المحدد';
    return 'زمان‌بندی انتخاب شده فاقد زیرنویس است';
  };

  const getNoResultsNotice = () => {
    if (uiLang === 'en') return 'No subtitles match your search or filter.';
    if (uiLang === 'ar') return 'لم يتم العثور على نتائج للبحث المطبق.';
    return 'هیچ زیرنویسی با فیلتر یا جستجوی فعلی یافت نشد.';
  };

  const draftBilingualSimulatorView = (item: SubtitleItem, config?: BilingualConfig) => {
    const isOrigTop = (config?.order || 'original-top') === 'original-top';
    const cleanTrans = sanitizeTranslation(item.originalText, item.translatedText);
    const first = isOrigTop ? item.originalText : cleanTrans;
    const second = isOrigTop 
      ? wrapText(cleanTrans, config?.wrapSecondary || 'none')
      : wrapText(item.originalText, config?.wrapSecondary || 'none');

    return (
      <div className="flex flex-col items-center gap-1 bg-black/85 px-4 py-2.5 rounded-xl border border-slate-700/80 shadow-2xl">
        <p className="text-xs sm:text-sm font-semibold text-white leading-relaxed">
          {first}
        </p>
        {config?.separator && config.separator !== '\n' && (
          <span className="text-[11px] text-slate-400 font-bold px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
            {config.separator}
          </span>
        )}
        <p
          className="text-xs sm:text-sm font-semibold leading-relaxed"
          style={{
            color: config?.secondaryColor || '#FFFF00',
            fontSize: `${(13 * (config?.secondarySizePercent || 85)) / 100}px`
          }}
        >
          {second}
        </p>
      </div>
    );
  };

  return (
    <div className="w-full bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 lg:p-6 shadow-md dark:shadow-xl backdrop-blur-sm flex flex-col gap-5 transition-colors">
      
      {/* Action Bar Header */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        
        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute ltr:right-3.5 rtl:left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={getSearchPlaceholder()}
            className="w-full bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-200 border border-slate-300 dark:border-slate-800 rounded-xl px-4 py-2 text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800 self-start lg:self-auto">
          <button
            onClick={() => setFilterMode('all')}
            className={`text-xs px-3 py-1.5 rounded-lg transition-colors ${
              filterMode === 'all'
                ? 'bg-indigo-600 text-white font-bold shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            {t.filterAll} ({items.length})
          </button>
          <button
            onClick={() => setFilterMode('translated')}
            className={`text-xs px-3 py-1.5 rounded-lg transition-colors ${
              filterMode === 'translated'
                ? 'bg-emerald-600 text-white font-bold shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            {t.filterTranslated}
          </button>
          <button
            onClick={() => setFilterMode('untranslated')}
            className={`text-xs px-3 py-1.5 rounded-lg transition-colors ${
              filterMode === 'untranslated'
                ? 'bg-amber-600 text-white font-bold shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            {t.filterUntranslated}
          </button>
          <button
            onClick={() => setFilterMode('modified')}
            className={`text-xs px-3 py-1.5 rounded-lg transition-colors ${
              filterMode === 'modified'
                ? 'bg-purple-600 text-white font-bold shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            {t.filterModified}
          </button>
        </div>

        {/* Global Action Tools */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowFindReplace(!showFindReplace)}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-xl transition-all"
            title={t.replaceWords}
          >
            <Replace className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            <span className="hidden sm:inline">{t.replaceWords}</span>
          </button>

          <button
            onClick={onFillEmptyWithOriginal}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-xl transition-all"
            title={t.fillEmptyLines}
          >
            <Layers className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
            <span className="hidden sm:inline">{t.fillEmptyLines}</span>
          </button>

          {onRepairCorruptedSubtitles && (
            <button
              type="button"
              onClick={onRepairCorruptedSubtitles}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 bg-slate-100 hover:bg-indigo-50 dark:bg-slate-800 dark:hover:bg-indigo-950/40 border border-slate-300 dark:border-slate-700 rounded-xl transition-all"
              title={uiLang === 'en' ? 'Clean duplicate original lines in translations' : 'پاکسازی و تفکیک متن‌های تکراری اصلی در ترجمه'}
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span className="hidden sm:inline">{uiLang === 'en' ? 'Clean Duplicates' : 'پاکسازی تکراری‌ها'}</span>
            </button>
          )}

          {onOpenBilingualModal && (
            <button
              type="button"
              onClick={onOpenBilingualModal}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl border transition-all ${
                bilingualConfig?.enabled
                  ? 'bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border-purple-300 dark:border-purple-700/60 ring-2 ring-purple-500/20 shadow-sm'
                  : 'bg-purple-50/50 hover:bg-purple-100 dark:bg-purple-950/30 dark:hover:bg-purple-900/40 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800/60'
              }`}
              title={t.bilingualSubtitles}
            >
              <Languages className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
              <span>{t.bilingualSubtitles}</span>
            </button>
          )}

          {onAddNewLine && (
            <button
              type="button"
              onClick={onAddNewLine}
              className="flex items-center gap-1 px-3 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/80 border border-indigo-200 dark:border-indigo-800 rounded-xl transition-all"
              title="Add a new subtitle line"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{uiLang === 'en' ? 'Add Line' : 'افزودن سطر'}</span>
            </button>
          )}
        </div>

      </div>

      {/* Find & Replace Bar */}
      {showFindReplace && (
        <form onSubmit={handleFindReplaceSubmit} className="bg-slate-50 dark:bg-slate-950 p-3.5 rounded-xl border border-indigo-500/30 flex flex-col sm:flex-row items-center gap-3">
          <input
            type="text"
            placeholder={getFindPlaceholder()}
            value={findText}
            onChange={(e) => setFindText(e.target.value)}
            className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-white"
          />
          <input
            type="text"
            placeholder={getReplacePlaceholder()}
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
            className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            className="w-full sm:w-auto px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shrink-0"
          >
            {t.applyReplace}
          </button>
        </form>
      )}

      {/* Subtitle Live Preview Simulator */}
      <div className="bg-slate-50 dark:bg-slate-950 rounded-xl p-4 border border-slate-200 dark:border-slate-800 flex flex-col gap-3 transition-colors">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200">
            <Eye className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{t.previewLiveSubtitle}</span>
            {bilingualConfig?.enabled && (
              <span className="text-[10px] bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/30 px-2 py-0.5 rounded-full font-mono font-bold">
                {t.bilingualActive}
              </span>
            )}
          </div>
          <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
            {currentTimeSec.toFixed(1)}s / {maxDuration.toFixed(1)}s
          </div>
        </div>

        {/* Video Canvas Simulator Box */}
        <div className="w-full min-h-[130px] sm:min-h-[150px] rounded-lg bg-slate-950 border border-slate-800 relative flex items-center justify-center p-4 overflow-hidden shadow-inner">
          <div className="absolute top-2 right-2 text-[10px] font-mono text-slate-500 uppercase">
            Simulator
          </div>

          {activeSimulatedItem ? (
            <div className="text-center flex flex-col items-center justify-center gap-1.5 max-w-xl animate-fade-in">
              {bilingualConfig?.enabled && activeSimulatedItem.translatedText.trim() ? (
                draftBilingualSimulatorView(activeSimulatedItem, bilingualConfig)
              ) : (
                <>
                  <p className="text-xs text-slate-400 font-mono opacity-80">
                    {activeSimulatedItem.originalText}
                  </p>
                  <p className="text-sm sm:text-base font-bold text-yellow-300 bg-black/75 px-3 py-1 rounded-md border border-yellow-500/20 shadow-lg">
                    {activeSimulatedItem.translatedText || activeSimulatedItem.originalText}
                  </p>
                </>
              )}
            </div>
          ) : (
            <span className="text-xs text-slate-500">
              {getNoSubtitleNotice()}
            </span>
          )}
        </div>

        {/* Player Seek Slider */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsPlaying(!isPlaying)}
            className="p-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 transition-colors"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>
          <input
            type="range"
            min={0}
            max={maxDuration || 100}
            step={0.1}
            value={currentTimeSec}
            onChange={(e) => setCurrentTimeSec(parseFloat(e.target.value))}
            className="w-full accent-indigo-500 cursor-pointer"
          />
        </div>
      </div>

      {/* Dual-Language Status & Control Strip */}
      {bilingualConfig?.enabled && (
        <div className="p-3 sm:p-3.5 rounded-xl bg-purple-50/80 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-sm">
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="flex items-center gap-1.5 font-bold text-purple-900 dark:text-purple-200">
              <Languages className="w-4 h-4 text-purple-600 dark:text-purple-400" />
              <span>{t.bilingualActive}:</span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-md bg-purple-100 dark:bg-purple-900/60 text-purple-800 dark:text-purple-300 font-medium text-[11px] border border-purple-200 dark:border-purple-800">
                {(bilingualConfig.order || 'original-top') === 'original-top' ? 'Original 🔼 / Translation 🔽' : 'Translation 🔼 / Original 🔽'}
              </span>
              <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-purple-100 dark:bg-purple-900/60 text-purple-800 dark:text-purple-300 font-medium text-[11px] border border-purple-200 dark:border-purple-800">
                <span
                  className="w-2.5 h-2.5 rounded-full border border-black/20"
                  style={{ backgroundColor: bilingualConfig.secondaryColor || '#FFFF00' }}
                />
                <span>{bilingualConfig.secondaryColor || '#FFFF00'}</span>
              </span>
              {bilingualConfig.separator && bilingualConfig.separator !== '\n' && (
                <span className="px-2 py-0.5 rounded-md bg-purple-100 dark:bg-purple-900/60 text-purple-800 dark:text-purple-300 font-mono text-[11px] border border-purple-200 dark:border-purple-800">
                  Sep: &quot;{bilingualConfig.separator}&quot;
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            <button
              type="button"
              onClick={() => setShowRowBilingualPreview(!showRowBilingualPreview)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-all ${
                showRowBilingualPreview
                  ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-800 hover:border-purple-400'
              }`}
              title={t.toggleRowBilingualPreview}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{uiLang === 'en' ? (showRowBilingualPreview ? 'Hide Row Previews' : 'Show Row Previews') : (showRowBilingualPreview ? 'مخفی‌سازی پیش‌نمایش سطرها' : 'نمایش پیش‌نمایش در سطرها')}</span>
            </button>

            {onOpenBilingualModal && (
              <button
                type="button"
                onClick={onOpenBilingualModal}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-purple-100 dark:bg-purple-900/50 hover:bg-purple-200 dark:hover:bg-purple-900/80 text-purple-900 dark:text-purple-200 text-xs font-bold transition-colors border border-purple-300 dark:border-purple-800"
              >
                <Sliders className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                <span>{uiLang === 'en' ? 'Settings' : 'تنظیمات'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Pagination Bar Header */}
      {filteredItems.length > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 bg-slate-50 dark:bg-slate-950 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
          <div className="text-slate-600 dark:text-slate-400 font-medium">
            {uiLang === 'en'
              ? `Showing ${(safeCurrentPage - 1) * pageSize + 1}–${Math.min(safeCurrentPage * pageSize, filteredItems.length)} of ${filteredItems.length} lines`
              : uiLang === 'ar'
              ? `عرض ${(safeCurrentPage - 1) * pageSize + 1}–${Math.min(safeCurrentPage * pageSize, filteredItems.length)} من إجمالي ${filteredItems.length} سطر`
              : `نمایش سطر ${(safeCurrentPage - 1) * pageSize + 1} تا ${Math.min(safeCurrentPage * pageSize, filteredItems.length)} از مجموع ${filteredItems.length} سطر`}
          </div>

          <div className="flex items-center gap-3">
            {/* Page Size Selector */}
            <div className="flex items-center gap-1">
              <span className="text-slate-500 text-[11px]">{uiLang === 'en' ? 'Per page:' : 'در هر صفحه:'}</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded px-2 py-1 text-xs text-slate-800 dark:text-slate-200"
              >
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={200}>200</option>
                <option value={0}>{uiLang === 'en' ? 'All' : 'همه'}</option>
              </select>
            </div>

            {/* Pagination Controls */}
            {pageSize > 0 && totalPages > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safeCurrentPage === 1}
                  className="px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 disabled:opacity-40 text-slate-700 dark:text-slate-300 font-semibold"
                >
                  {uiLang === 'en' ? 'Prev' : 'قبلی'}
                </button>
                <span className="px-2 font-mono text-slate-500">
                  {safeCurrentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safeCurrentPage === totalPages}
                  className="px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 disabled:opacity-40 text-slate-700 dark:text-slate-300 font-semibold"
                >
                  {uiLang === 'en' ? 'Next' : 'بعدی'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Subtitle Lines Grid */}
      <div className="flex flex-col gap-3 max-h-[600px] overflow-y-auto pr-1">
        {filteredItems.length === 0 ? (
          <div className="text-center py-12 text-slate-500 text-xs">
            {getNoResultsNotice()}
          </div>
        ) : (
          paginatedItems.map((item) => {
            const cleanTrans = sanitizeTranslation(item.originalText, item.translatedText);
            const isOrigTop = (bilingualConfig?.order || 'original-top') === 'original-top';
            const firstPreview = isOrigTop ? item.originalText : cleanTrans;
            const secondPreview = isOrigTop 
              ? wrapText(cleanTrans, bilingualConfig?.wrapSecondary || 'none')
              : wrapText(item.originalText, bilingualConfig?.wrapSecondary || 'none');

            return (
              <div
                key={item.id}
                className={`p-3.5 rounded-xl border transition-all duration-200 flex flex-col gap-2.5 ${
                  currentTimeSec >= item.startSeconds && currentTimeSec <= item.endSeconds
                    ? 'bg-indigo-50/80 dark:bg-indigo-950/30 border-indigo-400 dark:border-indigo-500/60 ring-1 ring-indigo-400/30 dark:ring-indigo-500/30'
                    : item.sourceModified
                    ? 'bg-purple-50/60 dark:bg-purple-950/20 border-purple-300 dark:border-purple-800'
                    : 'bg-slate-50/80 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                {/* Main Row: Timecode + Textareas + Actions */}
                <div className="flex flex-col md:flex-row items-stretch gap-3">
                  
                  {/* ID & Timestamp Badge */}
                  <div className="flex md:flex-col items-center justify-between md:justify-center gap-2 border-b md:border-b-0 ltr:md:border-r rtl:md:border-l border-slate-200 dark:border-slate-800/80 pb-2 md:pb-0 ltr:md:pr-3 rtl:md:pl-3 shrink-0">
                    <div className="flex items-center gap-1">
                      <span className="text-xs font-bold font-mono text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-200 dark:border-indigo-500/20">
                        #{item.id}
                      </span>
                      {item.sourceModified && (
                        <span className="text-[9px] font-bold text-purple-700 dark:text-purple-300 bg-purple-100 dark:bg-purple-900/40 px-1.5 py-0.5 rounded border border-purple-300 dark:border-purple-800">
                          Modified
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col gap-1 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400 dark:text-slate-500" />
                        <input
                          type="text"
                          value={item.startTime}
                          onChange={(e) => onSourceItemChange && onSourceItemChange(item.id, 'startTime', e.target.value)}
                          className="bg-transparent border-b border-dashed border-slate-300 dark:border-slate-700 focus:border-indigo-500 focus:outline-none w-20 text-center text-[10px]"
                        />
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-slate-400">→</span>
                        <input
                          type="text"
                          value={item.endTime}
                          onChange={(e) => onSourceItemChange && onSourceItemChange(item.id, 'endTime', e.target.value)}
                          className="bg-transparent border-b border-dashed border-slate-300 dark:border-slate-700 focus:border-indigo-500 focus:outline-none w-20 text-center text-[10px]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Side-by-Side Text Comparison */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 flex-1">
                    
                    {/* Editable Source Text Box */}
                    <div className="flex flex-col gap-1">
                      <span className="text-[10px] text-slate-500 font-semibold flex items-center justify-between">
                        <span>{t.originalTextLabel}:</span>
                        <span className="text-[9px] text-indigo-500">{uiLang === 'en' ? 'Editable Source' : 'قابل ویرایش'}</span>
                      </span>
                      <textarea
                        rows={2}
                        value={item.originalText}
                        onChange={(e) => onSourceItemChange && onSourceItemChange(item.id, 'originalText', e.target.value)}
                        placeholder="..."
                        className="w-full bg-slate-100 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5 text-xs text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-purple-500 focus:outline-none resize-none leading-relaxed font-mono"
                      />
                    </div>

                    {/* Translated Text Editor Box */}
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                          <Edit3 className="w-2.5 h-2.5" />
                          <span>{t.translatedTextLabel}:</span>
                        </span>
                        {item.translatedText.trim() && (
                          <span className="text-[9px] font-mono text-emerald-600 dark:text-emerald-400/80 font-bold">{t.completedLine}</span>
                        )}
                      </div>
                      <textarea
                        rows={2}
                        value={item.translatedText}
                        onChange={(e) => onItemChange(item.id, e.target.value)}
                        placeholder="..."
                        className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg p-2.5 text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none resize-none leading-relaxed"
                      />
                    </div>

                  </div>

                  {/* Single Line Action Controls */}
                  <div className="flex md:flex-col items-center justify-end gap-1.5 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => handleSingleTranslate(item.id)}
                      disabled={translatingLineId === item.id}
                      className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-500/10 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30 transition-colors disabled:opacity-50"
                      title={t.retranslateLine}
                    >
                      <Sparkles className={`w-3.5 h-3.5 ${translatingLineId === item.id ? 'animate-spin' : ''}`} />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyLine(item.id, item.translatedText || item.originalText)}
                      className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors"
                      title={t.copyText}
                    >
                      {copiedId === item.id ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => onItemChange(item.id, item.originalText)}
                      className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-colors"
                      title={t.restoreOriginal}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteItem(item.id)}
                      className="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 transition-colors"
                      title={t.deleteLine}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                </div>

                {/* Optional In-line Dual-Language Output Strip */}
                {bilingualConfig?.enabled && showRowBilingualPreview && item.originalText.trim() && item.translatedText.trim() && (
                  <div className="w-full mt-1 p-2.5 rounded-xl bg-black/90 text-center flex flex-col items-center justify-center gap-1 border border-slate-800/80 text-xs shadow-inner">
                    <div className="flex items-center justify-between w-full text-[10px] text-purple-400 font-mono border-b border-slate-800/80 pb-1">
                      <span className="flex items-center gap-1">
                        <Languages className="w-3 h-3" />
                        <span>{uiLang === 'en' ? 'Bilingual Output Preview' : 'پیش‌نمایش خروجی دوزبانه'}</span>
                      </span>
                      <span className="text-slate-500">
                        {isOrigTop ? 'Original 🔼 | Translation 🔽' : 'Translation 🔼 | Original 🔽'}
                      </span>
                    </div>

                    <p className="text-white font-medium leading-snug">{firstPreview}</p>
                    {bilingualConfig.separator && bilingualConfig.separator !== '\n' && (
                      <span className="text-[10px] text-slate-400 font-bold px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800">
                        {bilingualConfig.separator}
                      </span>
                    )}
                    <p
                      className="font-medium leading-snug transition-all"
                      style={{
                        color: bilingualConfig.secondaryColor || '#FFFF00',
                        fontSize: `${(12 * (bilingualConfig.secondarySizePercent || 85)) / 100}px`,
                      }}
                    >
                      {secondPreview}
                    </p>
                  </div>
                )}

              </div>
            );
          })
        )}
      </div>

      {/* Pagination Bar Footer */}
      {pageSize > 0 && totalPages > 1 && (
        <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-950 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
          <span className="text-slate-500 font-mono">
            {uiLang === 'en' ? `Page ${safeCurrentPage} of ${totalPages}` : `صفحه ${safeCurrentPage} از ${totalPages}`}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setCurrentPage((p) => Math.max(1, p - 1));
                window.scrollTo({ top: 300, behavior: 'smooth' });
              }}
              disabled={safeCurrentPage === 1}
              className="px-3 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 disabled:opacity-40 text-slate-800 dark:text-slate-200 font-semibold"
            >
              {uiLang === 'en' ? 'Previous Page' : 'صفحه قبلی'}
            </button>
            <button
              type="button"
              onClick={() => {
                setCurrentPage((p) => Math.min(totalPages, p + 1));
                window.scrollTo({ top: 300, behavior: 'smooth' });
              }}
              disabled={safeCurrentPage === totalPages}
              className="px-3 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 disabled:opacity-40 text-slate-800 dark:text-slate-200 font-semibold"
            >
              {uiLang === 'en' ? 'Next Page' : 'صفحه بعدی'}
            </button>
          </div>
        </div>
      )}

    </div>
  );
};
