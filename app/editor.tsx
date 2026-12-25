import {
  Undo2,
  Redo2,
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  ChevronDown,
  AlignLeft,
  AlignCenter,
  AlignRight,
  RemoveFormatting,
} from "lucide-react";
import { useState } from "react";

// Reconstruct formatted content with no attributes or arbitrary HTML.
export function clean(html: string) {
  const template = document.createElement("template");
  template.innerHTML = html;
  const allowed = new Set("P DIV BR H1 H2 B STRONG I EM U UL OL LI".split(" "));
  function copy(node: Node): Node {
    if (node.nodeType === 3)
      return document.createTextNode(node.textContent || "");
    if (!(node instanceof HTMLElement) || !allowed.has(node.tagName))
      return document.createTextNode(node.textContent || "");
    const el = document.createElement(node.tagName);
    if (["left", "center", "right"].includes(node.style.textAlign))
      el.style.textAlign = node.style.textAlign;
    node.childNodes.forEach((n) => el.appendChild(copy(n)));
    return el;
  }
  const result = document.createElement("div");
  template.content.childNodes.forEach((n) => result.appendChild(copy(n)));
  return result.innerHTML;
}
export function Toolbar({ focus }: { focus: () => void }) {
  const [open, set] = useState(false);
  function command(key: string, value?: string) {
    focus();
    document.execCommand(key, false, value);
    set(false);
  }
  function tool(key: string, label: string, Icon: typeof Bold) {
    return (
      <button
        key={key}
        title={label}
        aria-label={label}
        onClick={() => command(key)}
      >
        <Icon size={18} />
      </button>
    );
  }
  return (
    <div
      className="tools"
      onMouseDown={(e) => e.preventDefault()}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) set(false);
      }}
    >
      {tool("undo", "Undo", Undo2)}
      {tool("redo", "Redo", Redo2)}
      <i />
      <button onClick={() => set(!open)} aria-expanded={open}>
        Text style <ChevronDown size={15} />
      </button>
      {open && (
        <div className="dropdown">
          {["Paragraph", "Heading 1", "Heading 2"].map((label, i) => (
            <button
              key={label}
              onClick={() => command("formatBlock", ["p", "h1", "h2"][i])}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <i />
      {tool("bold", "Bold", Bold)}
      {tool("italic", "Italic", Italic)}
      {tool("underline", "Underline", Underline)}
      <i />
      {tool("insertUnorderedList", "Bulleted list", List)}
      {tool("insertOrderedList", "Numbered list", ListOrdered)}
      <i />
      {tool("justifyLeft", "Align left", AlignLeft)}
      {tool("justifyCenter", "Center", AlignCenter)}
      {tool("justifyRight", "Align right", AlignRight)}
      <i />
      {tool("removeFormat", "Clear inline formatting", RemoveFormatting)}
    </div>
  );
}
