import { ref } from "vue";

// The drag engine shared by the tree (re-order + re-parent) and the orderable-list
// form input (re-order only). Native HTML5 drag-and-drop — no extra dependency.
//
// Known limitation, stated rather than hidden: HTML5 DnD does not fire on touch
// devices. Both consumers therefore ALSO expose move up/down buttons, which keeps
// them usable on a phone and operable from the keyboard. Do not treat drag as the
// only way to reorder.

export type DropPosition = "before" | "after" | "inside";

export interface DropTarget {
	id: string;
	position: DropPosition;
}

export interface UseDragOrderOptions {
	/**
	 * Allow dropping INTO a row (re-parenting), not just between rows. The middle
	 * band of the row becomes an "inside" zone. Trees want this; flat lists don't.
	 */
	allowInside?: boolean;
	/**
	 * Veto a drop before it is offered — e.g. a tree refusing to drop a node into
	 * its own descendant. Return false and no drop indicator is shown.
	 */
	canDrop?: (dragId: string, targetId: string, position: DropPosition) => boolean;
}

export function useDragOrder(options: UseDragOrderOptions = {}) {
	const { allowInside = false, canDrop } = options;

	const draggingId = ref<string | null>(null);
	const target = ref<DropTarget | null>(null);

	const reset = () => {
		draggingId.value = null;
		target.value = null;
	};

	function start(event: DragEvent, id: string | number) {
		draggingId.value = String(id);
		if (event.dataTransfer) {
			event.dataTransfer.effectAllowed = "move";
			// Firefox refuses to start a drag unless some data is set.
			event.dataTransfer.setData("text/plain", String(id));
		}
	}

	/**
	 * Where in the row is the pointer? With re-parenting enabled the row splits into
	 * before / inside / after (25% / 50% / 25%); without it, simply top or bottom half.
	 */
	function positionFor(event: DragEvent, element: HTMLElement): DropPosition {
		const rect = element.getBoundingClientRect();
		const offset = event.clientY - rect.top;

		if (!allowInside) {
			return offset < rect.height / 2 ? "before" : "after";
		}
		if (offset < rect.height * 0.25) {
			return "before";
		}
		if (offset > rect.height * 0.75) {
			return "after";
		}
		return "inside";
	}

	function over(event: DragEvent, id: string | number) {
		const dragId = draggingId.value;
		if (!dragId) {
			return;
		}

		const targetId = String(id);
		// Dropping a row onto itself is a no-op, not a move.
		if (targetId === dragId) {
			target.value = null;
			return;
		}

		const position = positionFor(event, event.currentTarget as HTMLElement);
		if (canDrop && !canDrop(dragId, targetId, position)) {
			target.value = null;
			return;
		}

		// Only preventDefault when the drop is actually allowed — that is what makes
		// the cursor show "move" rather than "not allowed".
		event.preventDefault();
		if (event.dataTransfer) {
			event.dataTransfer.dropEffect = "move";
		}
		target.value = { id: targetId, position };
	}

	function leave(id: string | number) {
		if (target.value?.id === String(id)) {
			target.value = null;
		}
	}

	/**
	 * Complete the drag. Returns the drag id + where it landed, or null if the drop
	 * isn't valid — so the caller can just `if (!move) return`.
	 */
	function drop(event: DragEvent): { id: string; target: DropTarget } | null {
		event.preventDefault();
		const id = draggingId.value;
		const to = target.value;
		reset();
		if (!id || !to || to.id === id) {
			return null;
		}
		return { id, target: to };
	}

	const isDragging = (id: string | number) => draggingId.value === String(id);
	const dropHint = (id: string | number): DropPosition | null =>
		target.value?.id === String(id) ? target.value.position : null;

	return { draggingId, target, start, over, leave, drop, end: reset, isDragging, dropHint };
}
