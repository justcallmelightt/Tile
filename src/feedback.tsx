import { useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";

type FeedbackType = "idea" | "bug";

interface Draft {
  subject: string;
  body: string;
}

const COPY = {
  idea: {
    bodyLabel: "아이디어",
    subjectPlaceholder: "어떤 기능이 있으면 좋을까요?",
    bodyPlaceholder: "원하는 기능과 어떤 상황에서 도움이 될지 알려주세요.",
    heading: "아이디어 제안",
    tag: "아이디어"
  },
  bug: {
    bodyLabel: "발생한 문제",
    subjectPlaceholder: "어떤 문제가 발생했나요?",
    bodyPlaceholder: "실제로 나타난 현상을 자세히 알려주세요.",
    heading: "발생한 문제",
    tag: "버그"
  }
} as const;

function openIssue(type: FeedbackType, draft: Draft, steps: string, expected: string): void {
  const copy = COPY[type];
  const sections = [`## ${copy.heading}`, draft.body.trim()];
  if (type === "bug") {
    if (steps.trim()) sections.push("## 재현 방법", steps.trim());
    if (expected.trim()) sections.push("## 기대한 동작", expected.trim());
  }
  const url = new URL("https://github.com/justcallmelightt/Tile/issues/new");
  url.searchParams.set("title", `[${copy.tag}] ${draft.subject.trim()}`);
  url.searchParams.set("body", sections.join("\n\n"));
  const link = document.createElement("a");
  link.href = url.href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.click();
}

function FeedbackForm({ onClose }: { onClose: () => void }) {
  const [type, setType] = useState<FeedbackType>("idea");
  const [drafts, setDrafts] = useState<Record<FeedbackType, Draft>>({
    idea: { subject: "", body: "" },
    bug: { subject: "", body: "" }
  });
  const [steps, setSteps] = useState("");
  const [expected, setExpected] = useState("");
  const [status, setStatus] = useState(
    "GitHub 계정이 필요합니다. 다음 화면에서 확인 후 등록하며, 등록한 내용은 공개됩니다."
  );
  const copy = COPY[type];
  const draft = drafts[type];
  const updateDraft = (patch: Partial<Draft>) => {
    setDrafts((current) => ({ ...current, [type]: { ...current[type], ...patch } }));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!draft.subject.trim() || !draft.body.trim()) {
      setStatus("제목과 내용을 입력해 주세요.");
      return;
    }
    openIssue(type, draft, steps, expected);
    setStatus("GitHub에서 최종 등록해 주세요. 새 창이 열리지 않았다면 팝업 설정을 확인해 주세요. 입력 내용은 그대로 남아 있습니다.");
  };

  return (
    <form id="feedbackForm" onSubmit={submit}>
      <div className="setup-header">
        <div>
          <span className="dialog-eyebrow">함께 만드는 Tile</span>
          <h2 id="feedbackTitle">피드백 보내기 <span className="feature-stage-badge" aria-label="베타 기능">Beta</span></h2>
        </div>
        <button id="feedbackClose" className="dialog-close" type="button" aria-label="피드백 닫기" onClick={onClose}>×</button>
      </div>
      <fieldset className="feedback-types">
        <legend>어떤 이야기를 보내실 건가요?</legend>
        <label>
          <input type="radio" name="feedbackType" value="idea" checked={type === "idea"} onChange={() => setType("idea")} />
          <span>아이디어 제안</span>
        </label>
        <label>
          <input type="radio" name="feedbackType" value="bug" checked={type === "bug"} onChange={() => setType("bug")} />
          <span>버그 신고</span>
        </label>
      </fieldset>
      <label className="setup-field" htmlFor="feedbackSubject">
        <span>제목</span>
        <input id="feedbackSubject" maxLength={100} required placeholder={copy.subjectPlaceholder}
          value={draft.subject} onChange={(event) => updateDraft({ subject: event.target.value })} />
      </label>
      <label className="setup-field" htmlFor="feedbackBody">
        <span id="feedbackBodyLabel">{copy.bodyLabel}</span>
        <textarea id="feedbackBody" maxLength={2000} rows={5} required placeholder={copy.bodyPlaceholder}
          value={draft.body} onChange={(event) => updateDraft({ body: event.target.value })} />
      </label>
      <div id="feedbackBugFields" hidden={type !== "bug"}>
        <label className="setup-field" htmlFor="feedbackSteps">
          <span>문제를 다시 확인하는 방법 · 선택</span>
          <textarea id="feedbackSteps" maxLength={1200} rows={3} placeholder="어떤 화면에서 무엇을 눌렀을 때 발생했나요?"
            value={steps} onChange={(event) => setSteps(event.target.value)} />
        </label>
        <label className="setup-field" htmlFor="feedbackExpected">
          <span>기대했던 동작 · 선택</span>
          <input id="feedbackExpected" maxLength={300} placeholder="원래는 어떻게 동작해야 하나요?"
            value={expected} onChange={(event) => setExpected(event.target.value)} />
        </label>
      </div>
      <p className="feedback-privacy">비밀번호나 개인 정보는 적지 마세요. 시간표와 계정 정보는 자동으로 첨부하지 않습니다.</p>
      <p id="feedbackStatus" className="form-message" role="status">{status}</p>
      <button id="feedbackSubmit" className="primary-action feedback-submit" type="submit">GitHub에서 확인하고 등록</button>
    </form>
  );
}

// 창을 여닫는 움직임과 도구 메뉴는 아직 기존 코드가 맡는다.
const dialog = document.getElementById("feedbackDialog") as HTMLDialogElement;
const toolMenuToggle = document.getElementById("toolMenuToggle")!;

document.getElementById("feedbackLaunch")!.addEventListener("click", () => {
  document.getElementById("toolMenu")!.classList.remove("is-open");
  toolMenuToggle.setAttribute("aria-expanded", "false");
  document.getElementById("toolMenuPanel")!.setAttribute("aria-hidden", "true");
  window.TileApp?.setNativeDialogVisible?.(dialog, true);
});
dialog.addEventListener("close", () => toolMenuToggle.focus());
// Do not let the application's other modal handlers consume dialog keys.
dialog.addEventListener("keydown", (event) => event.stopPropagation());

createRoot(dialog).render(
  <FeedbackForm onClose={() => window.TileApp?.setNativeDialogVisible?.(dialog, false)} />
);
