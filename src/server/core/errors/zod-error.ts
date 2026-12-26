import type { ZodError } from "zod";
import { HTTP_STATUS } from "./codes";
import { toFieldErrors } from "@/lib/form-data";
import type { Normalized } from "./normalize";

export function handleZodError(error: ZodError): Normalized {
  return {
    statusCode: HTTP_STATUS.BAD_REQUEST,
    code: "VALIDATION_ERROR",
    message: "Check the highlighted fields.",
    fieldErrors: toFieldErrors(error),
  };
}
