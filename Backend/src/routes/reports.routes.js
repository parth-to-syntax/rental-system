import { Router } from "express";
import {
  getOrderSummary,
  getDashboardReport,
  getOrderSummaryReport,
  generateOrderSummaryPDF,
  generateCustomerRentalPDF
} from "../controllers/reports.controller.js";
import { verifyJWT } from "../middlewares/auth.middlewares.js";
import { verifyAdmin } from "../middlewares/admin.middlewares.js";

const router = Router();

// All routes require authentication
router.use(verifyJWT);

// Dashboard report (quick overview)
router.get("/dashboard", getDashboardReport);

// Order summary report (legacy)
router.get("/order-summary", getOrderSummary);

// New Order Summary Report endpoints (admin only)
router.get("/admin/order-summary", verifyAdmin, getOrderSummaryReport);
router.post("/admin/order-summary/pdf", verifyAdmin, generateOrderSummaryPDF);
router.post("/admin/customer-rentals/pdf", verifyAdmin, generateCustomerRentalPDF);

export default router;
