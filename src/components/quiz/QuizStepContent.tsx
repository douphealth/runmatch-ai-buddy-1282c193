import { lazy, Suspense, useState, useMemo, type RefObject } from 'react';
import { motion } from 'framer-motion';
import { QuizStep, QuizAnswers, popularBrands } from '@/lib/quiz-data';
import { Slider } from '@/components/ui/slider';
import { Input } from '@/components/ui/input';
import { Check, Search, X } from 'lucide-react';
import { assetPath } from '@/lib/asset-path';
import { QUIZ_ICONS } from '@/lib/quiz-icons';

// The shoe picker needs the whole shoe database; QuizFlow starts fetching it when the quiz opens.
const CurrentShoePicker = lazy(() => import('@/components/quiz/CurrentShoePicker'));

const renderIcon = (name: string | undefined, isSelected: boolean) => {
  if (!name) return null;
  const Icon = QUIZ_ICONS[name];
  if (!Icon) return null;
  return (
    <span
      className={`relative flex-shrink-0 inline-flex items-center justify-center w-11 h-11 md:w-12 md:h-12 rounded-xl transition-all duration-300 ${
        isSelected
          ? 'bg-gradient-to-br from-primary/25 to-primary/5 ring-1 ring-primary/40 shadow-[0_4px_16px_-4px_hsl(var(--primary)/0.4)]'
          : 'bg-gradient-to-br from-muted/40 to-muted/10 ring-1 ring-border/40 group-hover:ring-primary/30 group-hover:from-primary/10'
      }`}
    >
      <Icon
        className={`w-5 h-5 md:w-6 md:h-6 transition-colors duration-300 ${
          isSelected ? 'text-primary' : 'text-foreground/70 group-hover:text-primary'
        }`}
        strokeWidth={2}
      />
    </span>
  );
};

interface QuizStepContentProps {
  step: QuizStep;
  /** Focused when the question changes. */
  headingRef?: RefObject<HTMLHeadingElement>;
  answers: QuizAnswers;
  setAnswer: (key: string, value: string | number | string[]) => void;
  handleMultiSelect: (stepId: string, value: string) => void;
  onAutoAdvance?: () => void;
}

const QuizStepContent = ({ step, headingRef, answers, setAnswer, handleMultiSelect, onAutoAdvance }: QuizStepContentProps) => {
  const [brandSearch, setBrandSearch] = useState('');

  const filteredBrands = useMemo(() => {
    if (!brandSearch) return popularBrands;
    return popularBrands.filter(b => b.toLowerCase().includes(brandSearch.toLowerCase()));
  }, [brandSearch]);

  const selectedBrands = answers.brand;

  const toggleBrand = (brand: string) => {
    const lower = brand.toLowerCase();
    if (selectedBrands.includes(lower)) {
      setAnswer('brand', selectedBrands.filter(b => b !== lower));
    } else {
      setAnswer('brand', [...selectedBrands, lower]);
    }
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.02 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 8 },
    show: { opacity: 1, y: 0, transition: { duration: 0.2 } },
  };

  return (
    <div>
      {step.image && (
        <div className="mb-4 md:mb-6 overflow-hidden rounded-2xl ring-1 ring-border/40" aria-hidden="true">
          <img src={assetPath(step.image)} alt="" width={1200} height={400} decoding="async" className="h-24 w-full object-cover object-center sm:h-40 md:h-52" />
        </div>
      )}

      <div className="mb-5 md:mb-7">
        <h2 id="quiz-question" ref={headingRef} tabIndex={-1} className="text-2xl md:text-4xl font-bold uppercase tracking-tight mb-2 leading-tight outline-none">
          {step.title}
        </h2>
        <p className="text-sm md:text-base text-muted-foreground leading-relaxed">{step.subtitle}</p>
      </div>

      {/* Slider */}
      {step.type === 'slider' && step.sliderConfig && (
        <div className="space-y-6">
          <div className="text-center py-4">
            <div className="glass rounded-2xl inline-flex items-baseline gap-1 px-8 py-5">
              <span className="text-5xl md:text-7xl font-bold text-gradient tabular-nums">
                {answers.weeklyMileage}{answers.weeklyMileage === step.sliderConfig.max ? '+' : ''}
              </span>
              <span className="text-lg md:text-2xl text-muted-foreground ml-2 font-light">
                {step.sliderConfig.unit}/week
              </span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">about {Math.round(answers.weeklyMileage / 1.609)} miles</p>
          </div>
          <div className="px-2">
            <Slider
              value={[answers.weeklyMileage]}
              min={step.sliderConfig.min}
              max={step.sliderConfig.max}
              step={step.sliderConfig.step}
              onValueChange={([v]) => setAnswer('weeklyMileage', v)}
              className="py-4"
              aria-label="Distance per week in kilometers"
            />
          </div>
          {step.sliderConfig.labels && (
            <div className="flex justify-between text-[10px] md:text-xs text-muted-foreground px-1">
              {step.sliderConfig.labels.map(l => <span key={l}>{l}</span>)}
            </div>
          )}
          <div className="flex flex-wrap justify-center gap-2 mt-2">
            {[
              { label: 'Just starting', val: 0 },
              { label: '15 km', val: 15 },
              { label: '40 km', val: 40 },
              { label: '70 km', val: 70 },
            ].map(preset => (
              <button
                key={preset.label}
                type="button"
                aria-pressed={answers.weeklyMileage === preset.val}
                onClick={() => setAnswer('weeklyMileage', preset.val)}
                className={`text-xs md:text-sm px-4 min-h-11 rounded-full border transition-all ${
                  answers.weeklyMileage === preset.val
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border/50 text-muted-foreground hover:border-muted-foreground/50'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Optional: a shoe the runner already knows */}
      {step.type === 'shoe-select' && (
        <Suspense fallback={<div className="h-48 rounded-2xl glass animate-pulse" aria-label="Loading shoes" />}>
          <CurrentShoePicker answers={answers} setAnswer={setAnswer} />
        </Suspense>
      )}

      {/* Brand Multi-Select */}
      {step.type === 'brand-multi' && (
        <div className="space-y-4">
          {/* Search input */}
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={brandSearch}
              onChange={(e) => setBrandSearch(e.target.value)}
              placeholder="Search brands..."
              aria-label="Search brands"
              className="pl-11 h-12 md:h-14 text-base bg-card/50 border-border/50 rounded-xl focus:border-primary"
            />
            {brandSearch && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setBrandSearch('')}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Selected brands display */}
          {selectedBrands.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {selectedBrands.map(b => (
                <motion.button
                  key={b}
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0 }}
                  type="button"
                  aria-label={`Remove ${popularBrands.find((p) => p.toLowerCase() === b) ?? b}`}
                  onClick={() => toggleBrand(b)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary/20 text-primary text-xs font-semibold border border-primary/30"
                >
                  {popularBrands.find((p) => p.toLowerCase() === b) ?? b}
                  <X className="w-3 h-3" />
                </motion.button>
              ))}
            </div>
          )}

          {/* No preference button */}
          <motion.button
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
            type="button"
            aria-pressed={selectedBrands.length === 0}
            onClick={() => setAnswer('brand', [])}
            className={`w-full p-4 rounded-xl border-2 text-left transition-all ${
              selectedBrands.length === 0
                ? 'border-primary bg-primary/10 glow-primary-sm'
                : 'border-border/50 bg-card/50 hover:border-muted-foreground/30'
            }`}
          >
            <div className="flex items-center gap-3">
                            <div>
                <span className="font-semibold text-sm">No preference</span>
                <span className="block text-xs text-muted-foreground">We choose by fit, not by brand</span>
              </div>
              {selectedBrands.length === 0 && (
                <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="ml-auto w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                  <Check className="w-3 h-3 text-primary-foreground" />
                </motion.div>
              )}
            </div>
          </motion.button>

          {/* Popular brands grid */}
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-3 font-medium">
              {brandSearch ? `Results for "${brandSearch}"` : 'Choose one or more'}
            </p>
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="show"
              className="grid grid-cols-3 sm:grid-cols-4 gap-2"
            >
              {filteredBrands.map(brand => {
                const isSelected = selectedBrands.includes(brand.toLowerCase());
                return (
                  <motion.button
                    key={brand}
                    variants={itemVariants}
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => toggleBrand(brand)}
                    className={`relative min-h-12 p-2 sm:p-3 rounded-xl border transition-all text-center ${
                      isSelected
                        ? 'border-primary bg-primary/10 glow-primary-sm'
                        : 'border-border/50 bg-card/30 hover:border-muted-foreground/30 hover:bg-card/60'
                    }`}
                  >
                    {isSelected && (
                      <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-primary flex items-center justify-center">
                        <Check className="w-2.5 h-2.5 text-primary-foreground" />
                      </motion.div>
                    )}
                    <span className="font-semibold text-xs md:text-sm">{brand}</span>
                  </motion.button>
                );
              })}
            </motion.div>
            {brandSearch && filteredBrands.length === 0 && (
              <div className="text-center mt-4 py-4 glass rounded-xl">
                <p className="text-sm text-muted-foreground">
                  No matches found — try a different search
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Options (single & multi) — premium responsive grid */}
      {(step.type === 'single' || step.type === 'multi') && step.options && (
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="show"
          role="group"
          aria-labelledby="quiz-question"
          className={`grid gap-2.5 md:gap-3 ${step.options.length === 6 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}
        >
          {step.options.map(option => {
            const isSelected = step.type === 'multi'
              ? (answers[step.id as keyof QuizAnswers] as string[]).includes(option.value)
              : answers[step.id as keyof QuizAnswers] === option.value;

            return (
              <motion.button
                key={option.value}
                variants={itemVariants}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  if (step.type === 'multi') {
                    handleMultiSelect(step.id, option.value);
                  } else {
                    setAnswer(step.id, option.value);
                    onAutoAdvance?.();
                  }
                }}
                whileTap={{ scale: 0.98 }}
                className={`relative flex items-center gap-3.5 text-left p-3 pr-10 md:p-4 md:pr-10 rounded-2xl border-2 transition-colors group min-h-[68px] ${
                  isSelected
                    ? 'border-primary bg-primary/10 glow-primary-sm shadow-lg shadow-primary/20'
                    : 'border-border/50 bg-card/40 hover:border-primary/40 hover:bg-card/70'
                }`}
              >
                {isSelected && (
                  <motion.div
                    initial={{ scale: 0, rotate: -180 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 25 }}
                    className="absolute top-1/2 -mt-2.5 right-3 w-5 h-5 rounded-full bg-primary flex items-center justify-center"
                  >
                    <Check className="w-3 h-3 text-primary-foreground" strokeWidth={3} aria-hidden />
                  </motion.div>
                )}

                {option.icon && renderIcon(option.icon, isSelected)}
                <span className="min-w-0">
                  <span className="block font-bold text-[15px] leading-tight">{option.label}</span>
                  {option.description && <span className="block text-[13px] text-muted-foreground mt-0.5 leading-snug">{option.description}</span>}
                </span>
              </motion.button>
            );
          })}
        </motion.div>
      )}
    </div>
  );
};

export default QuizStepContent;
