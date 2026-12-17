/** Bỏ dấu tiếng Việt + chữ thường, để gõ "nguyen" vẫn tìm ra "Nguyễn" */
export const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
