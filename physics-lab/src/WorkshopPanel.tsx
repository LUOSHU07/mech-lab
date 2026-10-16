/**
 * 实验工坊面板（Modal）：选一个内置实验做模板，改标题/参数初值/预测问答，保存为「我的实验」
 * 设计规范：墨玉青主色、同屏一个主按钮、4pt 间距、触控目标 ≥36px
 */
import { useState } from "react";
import { SCENARIOS } from "./scenarios";
import { makeCustom, type StoredExp, type WorkshopDraft } from "./workshop";

interface Props {
  /** 编辑已有实验时传入；null = 新建 */
  editing: StoredExp | null;
  onSave: (exp: StoredExp) => void;
  onClose: () => void;
}

/** 从基础模型 id 反查图标（新建时随模板变化） */
function iconOf(baseId: string): string {
  const icons: Record<string, string> = {
    "free-fall-01": "🪂", "inclined-plane-01": "📐", "projectile-01": "🎯",
    "spring-01": "〰️", "collision-01": "💥", "conveyor-01": "🛤️",
    "plank-01": "🧱", "ramp-01": "⛰️", "bulletplank-01": "🔫",
    "vcircle-01": "🎠", "altfield-01": "⚡", "selector-01": "🧭",
    "equiv-01": "🪐", "massenergy-01": "⚛️",
  };
  return icons[baseId] ?? "🧪";
}

export default function WorkshopPanel({ editing, onSave, onClose }: Props) {
  const [baseId, setBaseId] = useState(
    () => editing?.scenario.id.replace(/^custom-(.+)-[0-9a-z]+$/, "$1") ?? SCENARIOS[1].id,
  );
  const base = SCENARIOS.find((s) => s.id === baseId) ?? SCENARIOS[1];
  const [title, setTitle] = useState(() => editing?.scenario.title ?? `我的·${base.title.replace(/（.*?）/g, "")}`);
  const [params, setParams] = useState<Record<string, number>>(() => {
    const src = editing?.scenario.params;
    const out: Record<string, number> = {};
    for (const p of base.params) {
      out[p.key] = src?.find((x) => x.key === p.key)?.default ?? p.default;
    }
    return out;
  });
  const [questions, setQuestions] = useState(() => {
    const src = editing?.scenario.questions;
    const rows = [{ prompt: "", answer: "" }, { prompt: "", answer: "" }];
    if (src) src.forEach((q, i) => { if (rows[i]) rows[i] = { prompt: q.prompt, answer: q.answer }; });
    return rows;
  });

  function switchBase(id: string) {
    const b = SCENARIOS.find((s) => s.id === id);
    if (!b) return;
    setBaseId(id);
    setTitle(`我的·${b.title.replace(/（.*?）/g, "")}`);
    setParams(Object.fromEntries(b.params.map((p) => [p.key, p.default])));
    setQuestions([{ prompt: "", answer: "" }, { prompt: "", answer: "" }]);
  }

  function save() {
    const draft: WorkshopDraft = { title, params, questions };
    const icon = iconOf(baseId);
    const exp = makeCustom(base, draft, icon);
    // 编辑模式：沿用原 id（覆盖更新），新建用生成的 id
    if (editing) {
      exp.scenario.id = editing.scenario.id;
      exp.createdAt = editing.createdAt;
    }
    onSave(exp);
  }

  return (
    <div className="fixed inset-0 z-40 bg-slate-900/40 flex items-start justify-center p-4 overflow-auto">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-xl my-6">
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <h2 className="text-base font-semibold text-[#085041]">
            🧪 实验工坊{editing ? " · 编辑" : " · 新建"}
          </h2>
          <button onClick={onClose} className="w-8 h-8 rounded-md hover:bg-slate-100 text-slate-500" title="关闭">
            ✕
          </button>
        </div>

        <div className="px-5 pb-4 space-y-4 max-h-[72vh] overflow-auto">
          {/* 基础模型 */}
          <label className="block">
            <div className="text-xs text-slate-600 mb-1">基于内置模型</div>
            <select
              value={baseId}
              onChange={(e) => switchBase(e.target.value)}
              disabled={!!editing}
              className="w-full border border-slate-300 rounded-md px-2 py-2 text-sm bg-white disabled:bg-slate-50"
            >
              {SCENARIOS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
            <div className="text-[11px] text-slate-400 mt-0.5">
              物理内核与真实环境（反弹/滑行/空气阻力/星球重力）与所选模型完全一致
            </div>
          </label>

          {/* 标题 */}
          <label className="block">
            <div className="text-xs text-slate-600 mb-1">实验名称</div>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={40}
              className="w-full border border-slate-300 rounded-md px-2.5 py-2 text-sm"
              placeholder="例如：我的·月球平抛挑战"
            />
          </label>

          {/* 参数初值 */}
          <div>
            <div className="text-xs text-slate-600 mb-1.5">参数初值（拖动即改，量程与内置一致）</div>
            <div className="space-y-2.5 bg-slate-50 border border-slate-100 rounded-lg p-3">
              {base.params.map((p) => (
                <label key={p.key} className="block">
                  <div className="flex justify-between text-xs mb-0.5">
                    <span className="text-slate-600">{p.label}</span>
                    <span className="font-mono text-[#0e7c66] font-semibold">
                      {params[p.key] ?? p.default}
                      {p.unit ? ` ${p.unit}` : ""}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={p.min}
                    max={p.max}
                    step={p.step}
                    value={params[p.key] ?? p.default}
                    onChange={(e) =>
                      setParams((old) => ({ ...old, [p.key]: Number(e.target.value) }))
                    }
                    className="w-full"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* 预测问答 */}
          <div>
            <div className="text-xs text-slate-600 mb-1.5">预测问答（可选，最多 2 条展示给学生）</div>
            {questions.map((q, i) => (
              <div key={i} className="space-y-1.5 mb-2 bg-white border border-slate-200 rounded-lg p-2.5">
                <input
                  value={q.prompt}
                  onChange={(e) =>
                    setQuestions((old) => old.map((x, j) => (j === i ? { ...x, prompt: e.target.value } : x)))
                  }
                  className="w-full border border-slate-200 rounded-md px-2 py-1.5 text-xs"
                  placeholder={`问题 ${i + 1}（例如：把 v₀ 加倍，射程会怎样？）`}
                  maxLength={120}
                />
                <textarea
                  value={q.answer}
                  onChange={(e) =>
                    setQuestions((old) => old.map((x, j) => (j === i ? { ...x, answer: e.target.value } : x)))
                  }
                  className="w-full border border-slate-200 rounded-md px-2 py-1.5 text-xs"
                  rows={2}
                  placeholder={`解析 ${i + 1}（学生预测后揭示）`}
                  maxLength={400}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 px-5 py-3 border-t border-slate-100">
          <button onClick={onClose} className="px-4 py-2 rounded-md text-sm border border-slate-300 hover:bg-slate-50">
            取消
          </button>
          <button
            onClick={save}
            className="px-5 py-2 rounded-md text-sm font-medium text-white bg-[#0e7c66] hover:bg-[#0b6554]"
          >
            {editing ? "保存修改" : "保存到我的实验"}
          </button>
        </div>
      </div>
    </div>
  );
}
