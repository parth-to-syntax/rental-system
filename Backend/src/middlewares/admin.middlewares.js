import { apierror } from "../utils/apierror.js";
import { asynchandler } from "../utils/asynchandler.js";

export const verifyAdmin = asynchandler(async (req, res, next) => {
  try {
    // Check if user exists and has admin role
    if (!req.user) {
      throw new apierror(401, "User not authenticated");
    }

    if (req.user.role !== 'admin') {
      throw new apierror(403, "Access denied. Admin privileges required");
    }

    next();
  } catch (error) {
    throw new apierror(403, error?.message || "Admin access denied");
  }
});
