"use client";

import { Check, MessageCircleQuestion } from "lucide-react";
import {
  getNextQuestion,
  type InterviewAnswers,
  type InterviewKey,
} from "@/lib/agent/interview";
import { cn } from "@/lib/utils";

export function AgentInterview({
  answers,
  onAnswer,
  disabled = false,
  questionKeys,
  hasAnalysis,
  compact = false,
}: {
  answers: InterviewAnswers;
  onAnswer: (key: InterviewKey, value: string) => void;
  questionKeys: InterviewKey[];
  hasAnalysis: boolean;
  disabled?: boolean;
  compact?: boolean;
}) {
  const question = getNextQuestion(answers, questionKeys);
  const answered = questionKeys.filter((key) => answers[key] !== undefined).length;
  const total = questionKeys.length;
  const rejected = answers.crop === "no_papa";

  if (!hasAnalysis) {
    return (
      <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm">
        <p className="font-bold text-primary">Analizando foto</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Luego preguntare solo lo necesario.
        </p>
      </div>
    );
  }

  if (rejected) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">
        <p className="font-bold text-amber-700">Este agente solo analiza papa</p>
        <p className="mt-1 text-muted-foreground">Este flujo requiere una planta de papa.</p>
      </div>
    );
  }

  if (!question) {
    return (
      <div className={cn("rounded-xl border border-primary/25 bg-primary/8", compact ? "p-3" : "p-4")}>
        <div className="flex items-center gap-2 text-primary"><Check className="size-4" /><p className="text-sm font-bold">Datos completos</p></div>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">No hay mas preguntas por ahora.</p>
      </div>
    );
  }

  return (
    <div className={cn("rounded-xl border border-primary/25 bg-white", compact ? "p-3" : "p-4")}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-primary">
          <MessageCircleQuestion className="size-4" /> MCA {Math.min(answered + 1, total)} de {total}
        </span>
        <span className="font-mono-aa text-[10px] text-muted-foreground">{Math.round((answered / Math.max(1, total)) * 100)}%</span>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-primary transition-all" style={{ width: `${(answered / Math.max(1, total)) * 100}%` }} /></div>
      <p className={cn("mt-4 font-bold leading-snug", compact ? "text-sm" : "text-base")}>{question.question}</p>
      <div className="mt-4 grid gap-2">
        {question.options.map((option) => (
          <button
            key={option.value}
            type="button"
            disabled={disabled}
            onClick={() => onAnswer(question.key, option.value)}
            className={cn(
              "rounded-xl border border-[var(--line-soft)] bg-white text-left text-sm transition-colors",
              compact ? "px-3 py-2" : "px-3 py-2.5",
              "hover:border-primary/40 hover:bg-primary/8 disabled:cursor-not-allowed disabled:opacity-50"
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
