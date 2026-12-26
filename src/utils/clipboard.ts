export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export interface CopyFeedbackOptions {
  text: string;
  button?: HTMLElement | null;
  status?: HTMLElement | null;
  /** Button label shown after a successful copy (button text is restored). */
  copiedText?: string;
  /** Status text shown after a successful copy. */
  statusText?: string;
  /** Status text shown when the clipboard API fails. */
  failureStatusText?: string;
  /** Classes swapped on the button while the copied state is shown. */
  activeClass?: string;
  inactiveClass?: string;
  restoreMs?: number;
  onFailure?: () => void;
}

export async function copyWithFeedback(opts: CopyFeedbackOptions): Promise<boolean> {
  const { button, status } = opts;
  const ok = await copyToClipboard(opts.text);
  if (!ok) {
    if (status && opts.failureStatusText) status.textContent = opts.failureStatusText;
    opts.onFailure?.();
    return false;
  }
  const originalText = button?.textContent ?? null;
  if (button && opts.copiedText !== undefined) button.textContent = opts.copiedText;
  if (button && opts.activeClass) button.classList.add(opts.activeClass);
  if (button && opts.inactiveClass) button.classList.remove(opts.inactiveClass);
  if (status && opts.statusText !== undefined) status.textContent = opts.statusText;
  window.setTimeout(() => {
    if (button && originalText !== null) button.textContent = originalText;
    if (button && opts.activeClass) button.classList.remove(opts.activeClass);
    if (button && opts.inactiveClass) button.classList.add(opts.inactiveClass);
    if (status) status.textContent = '';
  }, opts.restoreMs ?? 1800);
  return true;
}
