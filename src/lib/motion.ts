/** Whether the phone is set to reduce motion, so animations start paused. */
export function checkPrefersReducedMotion(): boolean {
	return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
