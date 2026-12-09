export interface TicketDividerProps {
  className?: string;
}

/**
 * Perforated dotted divider spanning a PaperCard width.
 * Pair with `<PaperCard notched>` to cut true semicircular side notches at this divider's Y position.
 */
export function TicketDivider({ className = '' }: TicketDividerProps) {
  return (
    <div
      data-ticket-divider="true"
      aria-hidden="true"
      className={`pi-ticket-divider my-2 ${className}`}
    >
      <div className="pi-ticket-divider__dots" />
    </div>
  );
}
