export const formatDateLabel = (date: string) => {
  const value = new Date(`${date}T00:00:00`);

  return new Intl.DateTimeFormat("es-CL", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit"
  }).format(value);
};
