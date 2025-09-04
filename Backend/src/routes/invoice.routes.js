import { Router } from "express";
import {
  createInvoice,
  getInvoiceById,
  getAllInvoices,
  getCustomerInvoices,
  processPayment,
  updateLateFees,
  generateInvoiceDocument,
  deleteInvoice
} from "../controllers/invoice.controller.js";
import { verifyJWT } from "../middlewares/auth.middlewares.js";
import PDFDocument from 'pdfkit';

const router = Router();

// All routes require authentication
router.use(verifyJWT);

// Admin routes
router.post("/", createInvoice);
router.get("/all", getAllInvoices);
router.get("/:invoice_id", getInvoiceById);
router.patch("/:invoice_id/payment", processPayment);
router.patch("/update-late-fees", updateLateFees);
router.get("/:invoice_id/document", generateInvoiceDocument);
router.delete("/:invoice_id", deleteInvoice);

// Customer routes
router.get("/customer/invoices", getCustomerInvoices);

// Generate invoice PDF
router.post('/generate', (req, res) => {
    const { customerName, items, invoiceNumber, date } = req.body;

    const doc = new PDFDocument();
    let buffers = [];
    doc.on('data', buffers.push.bind(buffers));
    doc.on('end', () => {
        let pdfData = Buffer.concat(buffers);
        res
            .writeHead(200, {
                'Content-Type': 'application/pdf',
                'Content-Disposition': `attachment; filename=invoice_${invoiceNumber}.pdf`,
                'Content-Length': pdfData.length,
            })
            .end(pdfData);
    });

    doc.fontSize(20).text('Invoice', { align: 'center' });
    doc.moveDown();
    doc.fontSize(12).text(`Invoice #: ${invoiceNumber}`);
    doc.text(`Date: ${date}`);
    doc.text(`Customer: ${customerName}`);
    doc.moveDown();

    doc.fontSize(14).text('Items:');
    doc.fontSize(12);
    items.forEach((item, idx) => {
        doc.text(`${idx + 1}. ${item.name} - Qty: ${item.quantity} - Price: $${item.price}`);
    });

    const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    doc.moveDown();
    doc.fontSize(14).text(`Total: $${total}`);

    doc.end();
});

export default router;
