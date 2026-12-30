import { ApiError } from "../utils/ApiError.js";

export function validate(schema, source = "body") {
  return function validateRequest(request, response, next) {
    const result = schema.safeParse(request[source]);

    if (!result.success) {
      return next(new ApiError(400, result.error.issues[0]?.message ?? "Invalid request"));
    }

    if (source === "query") {
      request.validatedQuery = result.data;
    } else {
      request[source] = result.data;
    }
    return next();
  };
}
