export const accountURL =
  import.meta.env.WXT_FIXTURE === "1"
    ? "http://127.0.0.1:3181/account"
    : "http://localhost:3000/account";
