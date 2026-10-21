/** 数据记录与判分面板：自动采样 → 表格 → CSV/实验报告导出 */
import { useEffect, useRef, useState } from "react";
import type { Engine } from "./core/physics";
import type { Scenario } from "./core/types";
import { buildReport, sampleRow, scoreInfo, toCsv, type SampleRow } from "./teaching";

const MAX_ROWS = 240;

export default function DataPanel({ engine, running, scenario }: { engine: Engine; running: boolean; scenario: Scenario }) {
  const [rows, setRows] = useState<SampleRow[]>([]);
  const [auto, setAuto] = useState(true);
  const [copied, setCopied] = useState(false);
  const runningRef = useRef(running);
  runningRef.current = running;

  // 实验或重置时清空记录
  useEffect(() => {
    setRows([]);
  }, [scenario.id]);

  // 自动采样：每 500ms 记一行（仅运行中）
  useEffect(() => {
    const timer = setInterval(() => {
      if (!runningRef.current) return;
      const row = sampleRow(engine);
      if (!row) return;
      setRows((old) => {
        const next = [...old, row];
        return next.length > MAX_ROWS ? next.slice(next.length - MAX_ROWS) : next;
      });
    }, 500);
    return () => clearInterval(timer);
  }, [engine]);

  const score = scoreInfo(engine);
  const view = rows.slice(-10);
  const keys = rows.length > 0 ? Object.keys(rows[rows.length - 1]) : [];

  function copyCsv() {
    navigator.clipboard.writeText(toCsv(rows)).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      },
      () => alert("复制失败"),
    );
  }

  function downloadReport() {
    const md = buildReport(scenario, engine, rows, score);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const a = document.createElement("a");
    a.download = `实验报告-${scenario.title}-${new Date().toISOString().slice(0, 10)}.md`;
    a.href = URL.createObjectURL(blob);
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const supported = sampleRow(engine) !== null;
  if (!supported) return null;

  return (
    <details className="card p-3 text-[13px]">
      <summary className="cursor-pointer font-medium text-slate-700 select-none">
        📋 数据记录与判分
        {score && (
          <span className={`ml-2 text-[12px] ${score.pass ? "text-[#0e7c66]" : "text-amber-600"}`}>{score.label}</span>
        )}
      </summary>

      {score && <div className="mt-2 text-[12px] text-slate-500 leading-relaxed">{score.detail}</div>}

      <div className="mt-2 flex items-center gap-2 flex-wrap">
        <label className="flex items-center gap-1 text-[12px] text-slate-500 cursor-pointer">
          <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} className="accent-[#0e7c66]" />
          自动采样（0.5s）
        </label>
        <button
          onClick={copyCsv}
          disabled={rows.length === 0}
          className="text-[12px] px-2 py-0.5 rounded border border-slate-300 hover:bg-slate-50 disabled:opacity-40"
        >
          {copied ? "✓ 已复制" : "复制 CSV"}
        </button>
        <button
          onClick={downloadReport}
          className="text-[12px] px-2 py-0.5 rounded bg-[#0e7c66] text-white hover:bg-[#0a6354] font-medium"
          title="导出 Markdown 实验报告（参数+判分+数据+问答）"
        >
          📄 导出实验报告
        </button>
        <button
          onClick={() => setRows([])}
          className="text-[12px] px-2 py-0.5 rounded border border-slate-300 hover:bg-slate-50 text-slate-500"
        >
          清空
        </button>
      </div>

      {rows.length === 0 ? (
        <div className="mt-2 text-[12px] text-slate-400">运行实验后自动记录数据（最多 {MAX_ROWS} 行）…</div>
      ) : (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-[12px] border-collapse">
            <thead>
              <tr>
                {keys.map((k) => (
                  <th key={k} className="text-left font-medium text-slate-500 border-b border-slate-200 px-1.5 py-1 whitespace-nowrap">
                    {k}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {view.map((row, i) => (
                <tr key={i}>
                  {keys.map((k) => (
                    <td key={k} className="px-1.5 py-0.5 font-mono border-b border-slate-50 whitespace-nowrap">
                      {String(row[k] ?? "")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="text-[11px] text-slate-400 mt-1">共 {rows.length} 行（显示最近 {view.length} 行）</div>
        </div>
      )}
    </details>
  );
}
