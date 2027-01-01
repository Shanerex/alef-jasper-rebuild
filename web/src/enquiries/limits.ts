/**
 * Length limits after trimming (plan: Form and validation). In its own file, without zod, so the
 * quote form (client code) and the server rules share the same numbers without the form
 * shipping the validation library.
 */
export const LIMITS = { name: 200, email: 254, phone: 50, company: 200, projectType: 200, message: 5000 } as const;
