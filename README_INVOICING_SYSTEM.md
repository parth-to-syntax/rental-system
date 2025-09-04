# Invoicing and Late Fee System

## Overview

The Invoicing and Late Fee System is a comprehensive solution for managing rental invoices, processing payments, and automatically calculating late fees for overdue rentals. This system integrates seamlessly with the existing reservation and rental request workflow.

## Key Features

### 1. Invoice Creation
- **Automatic Generation**: Invoices are created when rental orders are confirmed
- **Flexible Payment Options**: Support for full upfront, partial deposit, and installment payments
- **Security Deposits**: Configurable security deposit amounts
- **Custom Notes**: Admin and customer notes for each invoice

### 2. Payment Processing
- **Multiple Payment Methods**: Full upfront, partial deposit, and installment plans
- **Payment Tracking**: Real-time tracking of upfront payments and remaining balances
- **Installment Management**: Automatic creation and tracking of installment schedules
- **Payment Status Updates**: Automatic status updates based on payment completion

### 3. Late Fee Management
- **Automatic Calculation**: Daily late fees calculated automatically
- **Configurable Rules**: Customizable late fee rates and maximum daily caps
- **Grace Periods**: Configurable grace periods before late fees apply
- **Real-time Updates**: Late fees updated daily via cron jobs

### 4. Customer Experience
- **Invoice Viewing**: Customers can view all their invoices with filtering options
- **Payment Status**: Clear visibility into payment status and remaining balances
- **Document Download**: Downloadable invoice documents
- **Installment Tracking**: View installment schedules and payment status

## System Architecture

### Backend Components

#### 1. Invoice Model (`Backend/src/models/invoice.models.js`)
```javascript
// Key fields:
- invoice_number: Unique invoice identifier
- rental_request_id: Reference to rental request
- reservation_id: Reference to reservation
- customer_id: Customer reference
- product_id: Product reference
- total_amount: Total invoice amount
- payment_status: pending/partial/paid/overdue
- late_fees: Calculated late fees
- payment_details: Payment method and installment info
- late_fee_rules: Configurable late fee calculation rules
```

#### 2. Invoice Controller (`Backend/src/controllers/invoice.controller.js`)
- `createInvoice`: Create invoice when order is confirmed
- `processPayment`: Process customer payments
- `updateLateFees`: Update late fees for overdue invoices
- `generateInvoiceDocument`: Generate downloadable invoice documents
- `getAllInvoices`: Admin view of all invoices
- `getCustomerInvoices`: Customer view of their invoices

#### 3. Invoice Routes (`Backend/src/routes/invoice.routes.js`)
- `POST /api/v1/invoices`: Create new invoice
- `GET /api/v1/invoices/all`: Get all invoices (admin)
- `GET /api/v1/invoices/customer/invoices`: Get customer invoices
- `PATCH /api/v1/invoices/:id/payment`: Process payment
- `GET /api/v1/invoices/:id/document`: Download invoice document

#### 4. Cron Jobs (`Backend/src/utils/cronJobs.js`)
- **Late Fee Processing**: Daily at 8 AM
- **Automatic Updates**: Updates overdue invoices and sends notifications
- **Email Notifications**: Sends late fee alerts to customers

### Frontend Components

#### 1. Admin Invoice Management (`Frontend/src/pages/admin/InvoiceManagement.tsx`)
- **Invoice Creation**: Form to create invoices for confirmed rental requests
- **Invoice List**: Table view of all invoices with filtering
- **Payment Processing**: Process payments for pending invoices
- **Document Generation**: Download invoice documents
- **Status Management**: View and manage invoice statuses

#### 2. Customer Invoice View (`Frontend/src/pages/customer/MyInvoices.tsx`)
- **Invoice Overview**: Grid view of customer invoices
- **Status Filtering**: Filter by payment status
- **Payment Details**: View payment breakdowns and installments
- **Document Download**: Download personal invoice documents

## Workflow

### 1. Order Confirmation → Invoice Creation
```
Rental Request (Confirmed) → Create Invoice → Send Customer Notification
```

1. Admin confirms a rental request
2. System creates invoice with calculated totals
3. Customer receives notification about invoice creation
4. Invoice is marked as "sent" status

### 2. Payment Processing
```
Customer Payment → Update Invoice → Update Status → Send Confirmation
```

1. Customer makes payment (full or partial)
2. System updates payment details and remaining balance
3. Payment status is automatically updated
4. Customer receives payment confirmation

### 3. Late Fee Calculation
```
Daily Cron Job → Check Overdue Invoices → Calculate Late Fees → Update Totals
```

1. Daily cron job runs at 8 AM
2. System identifies overdue invoices
3. Late fees are calculated based on configurable rules
4. Invoice totals are updated
5. Customers receive late fee notifications

## Late Fee Rules

### Default Configuration
```javascript
late_fee_rules: {
  daily_rate: 0.1,        // 10% of daily rate per day
  max_daily_fee: 50,      // Maximum $50 per day
  grace_period_days: 1    // 1 day grace period
}
```

### Calculation Logic
```javascript
// Late fee calculation
const daysOverdue = Math.ceil((today - dueDate) / (1000 * 60 * 60 * 24));
const dailyLateFee = Math.min(
  dailyRate * lateFeeRate,
  maxDailyFee
);
const totalLateFees = dailyLateFee * daysOverdue;
```

## Payment Methods

### 1. Full Upfront Payment
- Customer pays entire amount before pickup
- Invoice status: "paid"
- No installments created

### 2. Partial Deposit
- Customer pays initial amount (e.g., 50%)
- Remaining balance split into installments
- Invoice status: "partial"

### 3. Installment Plan
- Automatic creation of installment schedule
- Due dates aligned with rental period
- Payment tracking for each installment

## Integration Points

### 1. Rental Request System
- Invoices created from confirmed rental requests
- Payment status affects rental request workflow
- Integration with reservation system

### 2. Notification System
- Invoice creation notifications
- Payment confirmation alerts
- Late fee warnings
- Overdue reminders

### 3. Email Service
- Invoice creation emails
- Payment confirmation emails
- Late fee notification emails
- Overdue reminder emails

## Security Features

### 1. Authentication
- All invoice routes protected by JWT verification
- Customer can only access their own invoices
- Admin access required for invoice management

### 2. Data Validation
- Payment amount validation
- Due date validation
- Status transition validation

### 3. Audit Trail
- Payment history tracking
- Status change logging
- Admin action logging

## Configuration Options

### 1. Late Fee Settings
```javascript
// Configurable via settings model
{
  late_fee_daily_rate: 0.1,      // 10% of daily rate
  late_fee_max_daily: 50,        // $50 maximum per day
  late_fee_grace_period: 1,      // 1 day grace period
  late_fee_notification_days: [1, 3, 7] // Notification schedule
}
```

### 2. Payment Settings
```javascript
{
  allow_partial_payments: true,
  require_security_deposit: true,
  default_security_deposit_rate: 0.2, // 20% of total
  installment_allowed: true,
  max_installments: 4
}
```

## Getting Started

### 1. Backend Setup
```bash
# Ensure all dependencies are installed
npm install

# Start the backend server
npm start
```

### 2. Frontend Setup
```bash
# Navigate to frontend directory
cd Frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

### 3. Database Setup
```bash
# MongoDB should be running
# The system will automatically create necessary collections
```

### 4. Cron Jobs
```bash
# Late fee processing runs automatically at 8 AM daily
# Notification processing runs every 5 minutes
# Cleanup jobs run daily at 2 AM
```

## API Endpoints

### Admin Endpoints
- `POST /api/v1/invoices` - Create invoice
- `GET /api/v1/invoices/all` - Get all invoices
- `PATCH /api/v1/invoices/:id/payment` - Process payment
- `DELETE /api/v1/invoices/:id` - Delete invoice

### Customer Endpoints
- `GET /api/v1/invoices/customer/invoices` - Get customer invoices
- `GET /api/v1/invoices/:id/document` - Download invoice document

### Utility Endpoints
- `PATCH /api/v1/invoices/update-late-fees` - Manual late fee update

## Usage Examples

### 1. Creating an Invoice
```javascript
// Admin creates invoice for confirmed rental request
const invoiceData = {
  rental_request_id: "req_id_123",
  payment_method: "partial_deposit",
  upfront_payment: 100,
  security_deposit: 50,
  notes: "Customer requested partial payment"
};

const response = await fetch('/api/v1/invoices', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  credentials: 'include',
  body: JSON.stringify(invoiceData)
});
```

### 2. Processing Payment
```javascript
// Process customer payment
const paymentData = {
  amount: 75,
  payment_method: "credit_card",
  notes: "Second installment payment"
};

const response = await fetch(`/api/v1/invoices/${invoiceId}/payment`, {
  method: 'PATCH',
  headers: { 'Content-Type': 'application/json' },
  credentials: 'include',
  body: JSON.stringify(paymentData)
});
```

### 3. Downloading Invoice Document
```javascript
// Download invoice as text document
const response = await fetch(`/api/v1/invoices/${invoiceId}/document`, {
  credentials: 'include'
});

const data = await response.json();
// Process and download document
```

## Monitoring and Maintenance

### 1. Daily Monitoring
- Check cron job logs for late fee processing
- Monitor invoice creation and payment processing
- Review overdue invoice reports

### 2. Weekly Tasks
- Review late fee calculations
- Check payment processing logs
- Monitor customer payment patterns

### 3. Monthly Tasks
- Analyze late fee revenue
- Review payment method preferences
- Update late fee rules if needed

## Troubleshooting

### Common Issues

#### 1. Late Fees Not Calculating
- Check cron job is running: `startLateFeeCronJob()`
- Verify MongoDB connection
- Check invoice due dates are set correctly

#### 2. Payment Processing Errors
- Verify invoice exists and is not already paid
- Check payment amount validation
- Ensure proper authentication

#### 3. Email Notifications Not Sending
- Check email service configuration
- Verify SMTP settings
- Check notification model data

### Debug Mode
```javascript
// Enable debug logging in invoice controller
console.log('Invoice creation:', invoiceData);
console.log('Payment processing:', paymentData);
console.log('Late fee calculation:', lateFeeData);
```

## Future Enhancements

### 1. Advanced Payment Methods
- Credit card processing integration
- Bank transfer support
- Digital wallet integration

### 2. Automated Collections
- Automatic payment reminders
- Collection agency integration
- Legal document generation

### 3. Analytics and Reporting
- Payment trend analysis
- Late fee revenue reports
- Customer payment behavior insights

### 4. Mobile App Support
- Push notifications for payments
- Mobile payment processing
- Offline invoice viewing

## Conclusion

The Invoicing and Late Fee System provides a robust foundation for managing rental payments and ensuring timely collections. With its automated late fee calculations, flexible payment options, and comprehensive customer management, it streamlines the rental business operations while maintaining excellent customer experience.

The system is designed to be scalable, maintainable, and easily extensible for future business needs. Regular monitoring and maintenance will ensure optimal performance and customer satisfaction.
