const hoursFormatter = new Intl.NumberFormat('es-CL', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function formatAttendanceHours(value) {
  const hours = Number(value);
  return hoursFormatter.format(Number.isFinite(hours) ? hours : 0);
}
