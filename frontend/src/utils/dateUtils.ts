export function formatDate(
  dateInput: string | number | Date | null | undefined,
  options: Intl.DateTimeFormatOptions = {}
): string {
  if (!dateInput) {
    return '—';
  }

  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  const defaultOptions: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...options
  };

  return date.toLocaleDateString('en-US', defaultOptions);
}

export function formatDateTime(
  dateInput: string | number | Date | null | undefined
): string {
  if (!dateInput) {
    return '—';
  }

  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
}
