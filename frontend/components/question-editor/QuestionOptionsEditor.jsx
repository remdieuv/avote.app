"use client";

import { useEffect, useRef, useState } from "react";
import { POLL_OPTIONS_MAX } from "@/lib/pollOptionsForm";
import {
  applyBulkOptionImport,
  canAddIndividualOption,
  getOptionSlotUsage,
  moveQuestionOption,
  remapIndexListAfterCompact,
  remapIndexListAfterMove,
  remapIndexListAfterRemove,
  retainOptionRowKeys,
} from "@/lib/questionOptionList";
import { QuestionOptionsBulkDialog } from "./QuestionOptionsBulkDialog";

let optionKeySeq = 0;

function nextOptionKey(idPrefix) {
  optionKeySeq += 1;
  return `${idPrefix}-opt-${optionKeySeq}`;
}

/**
 * @param {{
 *   idPrefix: string;
 *   options: string[];
 *   onChange: (next: string[]) => void;
 *   onRemove?: (index: number) => void;
 *   onBindingsChange?: (next: {
 *     options: string[];
 *     quizCorrectOrder: number;
 *     leadTriggerOrder: number;
 *   }) => void;
 *   disabled?: boolean;
 *   locked?: boolean;
 *   error?: string | null;
 *   maxOptions?: number;
 *   fixedContest?: boolean;
 *   quizCorrect?: boolean;
 *   quizCorrectOrder?: number;
 *   quizCorrectDisabled?: boolean;
 *   leadTriggerOrder?: number;
 *   onQuizCorrectOrderChange?: (value: number) => void;
 *   onLeadTriggerOrderChange?: (value: number) => void;
 *   quizCorrectHelp?: import("react").ReactNode;
 *   bulkHelp?: import("react").ReactNode;
 * }} props
 */
export function QuestionOptionsEditor({
  idPrefix,
  options,
  onChange,
  onRemove,
  onBindingsChange,
  disabled = false,
  locked = false,
  error = null,
  maxOptions = POLL_OPTIONS_MAX,
  fixedContest = false,
  quizCorrect = false,
  quizCorrectOrder = 0,
  quizCorrectDisabled = false,
  quizMultiCorrect = false,
  quizCorrectOrders = null,
  onQuizCorrectOrdersChange,
  leadTriggerOrder = 0,
  onQuizCorrectOrderChange,
  onLeadTriggerOrderChange,
  quizCorrectHelp = null,
  bulkHelp = null,
}) {
  const selectedOrders = Array.isArray(quizCorrectOrders)
    ? quizCorrectOrders
    : [Number(quizCorrectOrder) || 0];
  const rows = Array.isArray(options) ? options : [];
  const blocked = disabled || locked || fixedContest;
  const slots = getOptionSlotUsage(rows, maxOptions);
  const remainingBulk = slots.remaining;
  const canAdd = !blocked && canAddIndividualOption(rows, maxOptions);
  const canRemove = !blocked && rows.length > 2;
  const canReorder = !blocked && rows.length > 1;
  const canBulk = !blocked && remainingBulk > 0;
  const selectedQuiz = Math.min(
    Math.max(0, Number(quizCorrectOrder) || 0),
    Math.max(0, rows.length - 1),
  );
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [dragFrom, setDragFrom] = useState(/** @type {number | null} */ (null));
  const [dragOver, setDragOver] = useState(/** @type {number | null} */ (null));
  const keysRef = useRef(/** @type {string[]} */ ([]));

  keysRef.current = retainOptionRowKeys(keysRef.current, rows.length, () =>
    nextOptionKey(idPrefix),
  );

  useEffect(() => {
    if (blocked) {
      setBulkOpen(false);
      setBulkText("");
    }
  }, [blocked]);

  function commitBindings(next) {
    if (typeof onBindingsChange === "function") {
      onBindingsChange(next);
      return;
    }
    onChange(next.options);
    onQuizCorrectOrderChange?.(next.quizCorrectOrder);
    onLeadTriggerOrderChange?.(next.leadTriggerOrder);
  }

  function updateRow(index, value) {
    if (blocked) return;
    const next = [...rows];
    next[index] = value;
    onChange(next);
  }

  function removeRow(index) {
    if (!canRemove) return;
    keysRef.current = keysRef.current.filter((_, i) => i !== index);
    if (quizMultiCorrect) {
      onQuizCorrectOrdersChange?.(remapIndexListAfterRemove(selectedOrders, index));
    }
    if (typeof onRemove === "function") {
      onRemove(index);
      return;
    }
    onChange(rows.filter((_, i) => i !== index));
  }

  function addRow() {
    if (!canAdd) return;
    keysRef.current = [...keysRef.current, nextOptionKey(idPrefix)];
    onChange([...rows, ""]);
  }

  function moveRow(from, to) {
    if (!canReorder) return;
    const moved = moveQuestionOption(
      {
        options: rows,
        quizCorrectOrder,
        leadTriggerOrder,
      },
      from,
      to,
    );
    if (!moved.moved) return;
    const keys = [...keysRef.current];
    const [key] = keys.splice(from, 1);
    keys.splice(to, 0, key);
    keysRef.current = keys;
    commitBindings({
      options: moved.options,
      quizCorrectOrder: moved.quizCorrectOrder,
      leadTriggerOrder: moved.leadTriggerOrder,
    });
    if (quizMultiCorrect) {
      onQuizCorrectOrdersChange?.(remapIndexListAfterMove(selectedOrders, from, to));
    }
  }

  function openBulk() {
    if (!canBulk) return;
    setBulkText("");
    setBulkOpen(true);
  }

  function cancelBulk() {
    setBulkOpen(false);
    setBulkText("");
  }

  function confirmBulk() {
    if (blocked) return;
    const applied = applyBulkOptionImport({
      options: rows,
      quizCorrectOrder,
      leadTriggerOrder,
      text: bulkText,
      maxOptions,
    });
    if (!applied.ok) return;
    keysRef.current = applied.options.map(() => nextOptionKey(idPrefix));
    commitBindings({
      options: applied.options,
      quizCorrectOrder: applied.quizCorrectOrder,
      leadTriggerOrder: applied.leadTriggerOrder,
    });
    if (quizMultiCorrect) {
      onQuizCorrectOrdersChange?.(
        remapIndexListAfterCompact(rows, selectedOrders),
      );
    }
    setBulkOpen(false);
    setBulkText("");
  }

  return (
    <div className="qe-options" data-testid="question-options-editor">
      {quizCorrectHelp ? (
        <div className="qe-label-row">
          <p className="qe-label" id={`${idPrefix}-options-label`}>
            Réponses
          </p>
          {quizCorrectHelp}
        </div>
      ) : (
        <p className="qe-label" id={`${idPrefix}-options-label`}>
          Réponses
        </p>
      )}
      <ol className="qe-option-list" aria-labelledby={`${idPrefix}-options-label`}>
        {rows.map((value, index) => {
          const inputId = `${idPrefix}-option-${index}`;
          const rowKey = keysRef.current[index] || inputId;
          return (
            <li
              key={rowKey}
              className={`qe-option-row${quizCorrect ? " has-quiz" : ""}${
                dragFrom === index ? " is-dragging" : ""
              }${dragOver === index && dragFrom !== index ? " is-drop-target" : ""}`}
              onDragOver={(event) => {
                if (!canReorder || dragFrom == null) return;
                event.preventDefault();
                setDragOver(index);
              }}
              onDrop={(event) => {
                if (!canReorder || dragFrom == null) return;
                event.preventDefault();
                moveRow(dragFrom, index);
                setDragFrom(null);
                setDragOver(null);
              }}
            >
              <button
                type="button"
                className="qe-drag-handle"
                draggable={canReorder}
                disabled={!canReorder}
                aria-label={`Déplacer la réponse ${index + 1}`}
                title={`Déplacer la réponse ${index + 1}`}
                onDragStart={(event) => {
                  if (!canReorder) return;
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/plain", String(index));
                  setDragFrom(index);
                }}
                onDragEnd={() => {
                  setDragFrom(null);
                  setDragOver(null);
                }}
              >
                <span aria-hidden>⋮⋮</span>
              </button>
              <span className="qe-option-num" aria-hidden>
                {index + 1}
              </span>
              <label className="qe-sr-only" htmlFor={inputId}>
                Réponse {index + 1}
              </label>
              <input
                id={inputId}
                type="text"
                value={value}
                onChange={(e) => updateRow(index, e.target.value)}
                disabled={blocked}
                placeholder={`Réponse ${index + 1}`}
                className="qe-input"
              />
              {quizCorrect ? (
                <div className="qe-quiz-pick-row">
                  <label className="qe-quiz-pick">
                    <input
                      type={quizMultiCorrect ? "checkbox" : "radio"}
                      name={`${idPrefix}-quiz-correct`}
                      checked={
                        quizMultiCorrect
                          ? selectedOrders.includes(index)
                          : selectedQuiz === index
                      }
                      disabled={disabled || quizCorrectDisabled}
                      onChange={() => {
                        if (!quizMultiCorrect) {
                          onQuizCorrectOrderChange?.(index);
                          return;
                        }
                        const next = selectedOrders.includes(index)
                          ? selectedOrders.filter((order) => order !== index)
                          : [...selectedOrders, index];
                        onQuizCorrectOrdersChange?.(next);
                      }}
                    />
                    <span>Bonne réponse</span>
                  </label>
                </div>
              ) : null}
              <div className="qe-option-move">
                <button
                  type="button"
                  className="qe-icon-btn"
                  disabled={!canReorder || index === 0}
                  onClick={() => moveRow(index, index - 1)}
                  aria-label={`Monter la réponse ${index + 1}`}
                  title="Monter"
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="qe-icon-btn"
                  disabled={!canReorder || index === rows.length - 1}
                  onClick={() => moveRow(index, index + 1)}
                  aria-label={`Descendre la réponse ${index + 1}`}
                  title="Descendre"
                >
                  ↓
                </button>
              </div>
              <button
                type="button"
                className="qe-icon-btn"
                disabled={!canRemove}
                onClick={() => removeRow(index)}
                aria-label={`Supprimer la réponse ${index + 1}`}
                title={`Supprimer la réponse ${index + 1}`}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
                  <path
                    d="M5 7h14M10 7V5h4v2M8 7v12h8V7"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </li>
          );
        })}
      </ol>
      {fixedContest ? (
        <p className="qe-help">Les réponses du concours sont fixées à Oui / Non.</p>
      ) : (
        <div className="qe-option-actions">
          <button
            type="button"
            className="qe-add-btn"
            disabled={!canAdd}
            onClick={addRow}
          >
            Ajouter une réponse
          </button>
          <span className="qe-bulk-help">
            <button
              type="button"
              className="qe-add-btn qe-bulk-btn"
              disabled={!canBulk}
              onClick={openBulk}
            >
              Ajouter en masse
            </button>
            {bulkHelp}
          </span>
        </div>
      )}
      {!fixedContest && remainingBulk === 0 ? (
        <p className="qe-help">
          {maxOptions > POLL_OPTIONS_MAX
            ? `Cette question historique compte déjà ${maxOptions} réponses. Vous pouvez les conserver, sans en ajouter.`
            : `Maximum ${maxOptions} réponses.`}
        </p>
      ) : null}
      <p className="qe-help">Les lignes vides sont ignorées à l’enregistrement.</p>
      {error ? (
        <p className="qe-error" role="alert">
          {error}
        </p>
      ) : null}
      <QuestionOptionsBulkDialog
        open={bulkOpen}
        text={bulkText}
        options={rows}
        maxOptions={maxOptions}
        disabled={blocked}
        onTextChange={setBulkText}
        onCancel={cancelBulk}
        onConfirm={confirmBulk}
      />
    </div>
  );
}
