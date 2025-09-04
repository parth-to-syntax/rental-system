import { asynchandler } from "../utils/asynchandler.js";
import { apierror } from "../utils/apierror.js";
import { apiresponse } from "../utils/apiresponse.js";
import { Product } from "../models/products.models.js";
import { RentalRequest } from "../models/rentalRequest.models.js";
import { User } from "../models/user.models.js";
import { Reservation } from "../models/reservation.models.js";
import Invoice from "../models/invoice.models.js";
import PDFDocument from 'pdfkit';

// Get order summary report with date range filtering and admin-specific data
const getOrderSummaryReport = asynchandler(async (req, res) => {
  try {
    const { range = '7d', page = 1, pageSize = 25 } = req.query;
    const adminId = req.user._id; // Admin ID from authenticated user
    
    let startDate = new Date();
    let endDate = new Date();
    
    // Calculate date range based on range parameter
    switch (range) {
      case '7d':
        startDate.setDate(startDate.getDate() - 7);
        break;
      case '30d':
        startDate.setDate(startDate.getDate() - 30);
        break;
      case 'quarter':
        // Previous calendar quarter
        const currentMonth = startDate.getMonth();
        const currentQuarter = Math.floor(currentMonth / 3);
        const previousQuarter = currentQuarter === 0 ? 3 : currentQuarter - 1;
        const previousQuarterStartMonth = previousQuarter * 3;
        startDate.setMonth(previousQuarterStartMonth);
        startDate.setDate(1);
        startDate.setFullYear(startDate.getFullYear() - (previousQuarter === 3 ? 1 : 0));
        endDate = new Date(startDate);
        endDate.setMonth(startDate.getMonth() + 3);
        endDate.setDate(0); // Last day of the quarter
        break;
      case 'year':
        // Previous calendar year
        startDate.setFullYear(startDate.getFullYear() - 1);
        startDate.setMonth(0);
        startDate.setDate(1);
        endDate = new Date(startDate);
        endDate.setFullYear(startDate.getFullYear() + 1);
        endDate.setDate(0);
        break;
      default:
        startDate.setDate(startDate.getDate() - 7);
    }

    // Reset time to start/end of day for accurate filtering
    startDate.setHours(0, 0, 0, 0);
    endDate.setHours(23, 59, 59, 999);

    console.log('Date range:', { startDate, endDate, range, adminId });

    // Build aggregation pipeline for comprehensive reporting
    const pipeline = [
      // Match orders for this admin and date range
      {
        $match: {
          createdAt: { $gte: startDate, $lte: endDate }
        }
      },
      // Lookup customer details
      {
        $lookup: {
          from: "users",
          localField: "customer_id",
          foreignField: "_id",
          as: "customer"
        }
      },
      // Lookup product details
      {
        $lookup: {
          from: "products",
          localField: "product_id",
          foreignField: "_id",
          as: "product"
        }
      },
      // Unwind arrays
      {
        $unwind: {
          path: "$customer",
          preserveNullAndEmptyArrays: true
        }
      },
      {
        $unwind: {
          path: "$product",
          preserveNullAndEmptyArrays: true
        }
      },
      // Add computed fields
      {
        $addFields: {
          customerName: { $ifNull: ["$customer.name", "$customer_name"] },
          customerEmail: { $ifNull: ["$customer.email", "$customer_email"] },
          productName: { $ifNull: ["$product.name", "$product_name"] }
        }
      }
    ];

    // Execute aggregation for summary data
    const summaryPipeline = [
      ...pipeline,
      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          totalRevenue: { $sum: "$total_amount" },
          orders: { $push: "$$ROOT" }
        }
      }
    ];

    const summaryResult = await RentalRequest.aggregate(summaryPipeline);
    const summary = summaryResult[0] || { totalOrders: 0, totalRevenue: 0, orders: [] };

    // Calculate additional metrics
    const avgOrderValue = summary.totalOrders > 0 ? summary.totalRevenue / summary.totalOrders : 0;
    
    // Count orders by status
    const statusPipeline = [
      ...pipeline,
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 }
        }
      }
    ];
    
    const statusResults = await RentalRequest.aggregate(statusPipeline);
    const byStatus = {};
    statusResults.forEach(item => {
      byStatus[item._id] = item.count;
    });

    // Get top 5 products by order count
    const topProductsPipeline = [
      ...pipeline,
      {
        $group: {
          _id: "$product_id",
          productName: { $first: "$productName" },
          ordersCount: { $sum: 1 },
          totalAmount: { $sum: "$total_amount" }
        }
      },
      { $sort: { ordersCount: -1 } },
      { $limit: 5 }
    ];
    
    const topProducts = await RentalRequest.aggregate(topProductsPipeline);

    // Get top 5 customers by total amount
    const topCustomersPipeline = [
      ...pipeline,
      {
        $group: {
          _id: "$customer_id",
          customerName: { $first: "$customerName" },
          customerEmail: { $first: "$customerEmail" },
          totalAmount: { $sum: "$total_amount" },
          ordersCount: { $sum: 1 }
        }
      },
      { $sort: { totalAmount: -1 } },
      { $limit: 5 }
    ];
    
    const topCustomers = await RentalRequest.aggregate(topCustomersPipeline);

    // Get active rentals count (orders with status 'approved' or 'completed')
    const activeRentals = await RentalRequest.countDocuments({
      createdAt: { $gte: startDate, $lte: endDate },
      status: { $in: ['approved', 'completed'] }
    });

    // Get pending orders count
    const pendingOrders = await RentalRequest.countDocuments({
      createdAt: { $gte: startDate, $lte: endDate },
      status: 'pending'
    });

    // Get paginated orders list
    const ordersPipeline = [
      ...pipeline,
      { $sort: { createdAt: -1 } },
      { $skip: (parseInt(page) - 1) * parseInt(pageSize) },
      { $limit: parseInt(pageSize) },
      {
        $project: {
          orderId: "$_id",
          customerName: 1,
          customerEmail: 1,
          productName: 1,
          quantity: 1,
          totalAmount: 1,
          status: 1,
          paymentStatus: 1,
          createdAt: 1,
          rentalPeriod: 1,
          pickupAddress: 1,
          deliveryAddress: 1
        }
      }
    ];

    const orders = await RentalRequest.aggregate(ordersPipeline);

    // Get total count for pagination
    const totalCount = await RentalRequest.countDocuments({
      createdAt: { $gte: startDate, $lte: endDate }
    });

    const report = {
      summary: {
        totalOrders: summary.totalOrders,
        totalRevenue: Math.round(summary.totalRevenue * 100) / 100,
        avgOrderValue: Math.round(avgOrderValue * 100) / 100,
        activeRentals,
        pendingOrders
      },
      byStatus,
      topProducts: topProducts.map(item => ({
        productId: item._id,
        name: item.productName,
        ordersCount: item.ordersCount,
        totalAmount: Math.round(item.totalAmount * 100) / 100
      })),
      topCustomers: topCustomers.map(item => ({
        customerId: item._id,
        name: item.customerName,
        totalAmount: Math.round(item.totalAmount * 100) / 100
      })),
      orders,
      meta: {
        page: parseInt(page),
        pageSize: parseInt(pageSize),
        total: totalCount,
        totalPages: Math.ceil(totalCount / parseInt(pageSize))
      },
      dateRange: {
        start: startDate.toISOString(),
        end: endDate.toISOString(),
        range
      }
    };

    res.status(200).json(new apiresponse(200, report, "Order summary report generated successfully"));
  } catch (error) {
    console.error('Error in getOrderSummaryReport:', error);
    res.status(500).json(new apiresponse(500, null, `Error generating report: ${error.message}`));
  }
});

// Generate PDF report
const generateOrderSummaryPDF = asynchandler(async (req, res) => {
  try {
    const { range = '7d', includeDetails = true, page = 1, pageSize = 100 } = req.body;
    const adminId = req.user._id;
    
    // Calculate date range
    let startDate = new Date();
    let endDate = new Date();
    
    switch (range) {
      case '7d':
        startDate.setDate(startDate.getDate() - 7);
        break;
      case '30d':
        startDate.setDate(startDate.getDate() - 30);
        break;
      case 'quarter':
        const currentMonth = startDate.getMonth();
        const currentQuarter = Math.floor(currentMonth / 3);
        const previousQuarter = currentQuarter === 0 ? 3 : currentQuarter - 1;
        const previousQuarterStartMonth = previousQuarter * 3;
        startDate.setMonth(previousQuarterStartMonth);
        startDate.setDate(1);
        startDate.setFullYear(startDate.getFullYear() - (previousQuarter === 3 ? 1 : 0));
        endDate = new Date(startDate);
        endDate.setMonth(startDate.getMonth() + 3);
        endDate.setDate(0);
        break;
      case 'year':
        startDate.setFullYear(startDate.getFullYear() - 1);
        startDate.setMonth(0);
        startDate.setDate(1);
        endDate = new Date(startDate);
        endDate.setFullYear(startDate.getFullYear() + 1);
        endDate.setDate(0);
        break;
      default:
        startDate.setDate(startDate.getDate() - 7);
    }

    startDate.setHours(0, 0, 0, 0);
    endDate.setHours(23, 59, 59, 999);

    // Get all rental requests in the date range
    const rentalRequests = await RentalRequest.find({
      createdAt: { $gte: startDate, $lte: endDate }
    }).populate('customer_id', 'name email phone_number')
      .populate('product_id', 'name category')
      .sort({ createdAt: -1 });

    // Create PDF document
    const doc = new PDFDocument({
      size: 'A4',
      margin: 50
    });

    // Set response headers for PDF download
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="order-summary-${range}-${new Date().toISOString().split('T')[0]}.pdf"`);

    // Pipe PDF to response
    doc.pipe(res);

    // Add header
    doc.fontSize(24)
       .font('Helvetica-Bold')
       .text('Order Summary Report', { align: 'center' })
       .moveDown(0.5);

    doc.fontSize(14)
       .font('Helvetica')
       .text(`Generated for Admin: ${req.user.name}`, { align: 'center' })
       .moveDown(0.5);

    doc.fontSize(12)
       .text(`Date Range: ${startDate.toLocaleDateString()} to ${endDate.toLocaleDateString()}`)
       .text(`Report Period: ${range.toUpperCase()}`)
       .text(`Generated On: ${new Date().toLocaleString()}`)
       .moveDown(1);

    // Add summary section
    doc.fontSize(16)
       .font('Helvetica-Bold')
       .text('Summary')
       .moveDown(0.5);

    const totalOrders = rentalRequests.length;
    const totalRevenue = rentalRequests.reduce((sum, req) => sum + (req.total_amount || 0), 0);
    const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

    doc.fontSize(12)
       .font('Helvetica')
       .text(`Total Orders: ${totalOrders}`)
       .text(`Total Revenue: ₹${totalRevenue.toFixed(2)}`)
       .text(`Average Order Value: ₹${avgOrderValue.toFixed(2)}`)
       .moveDown(1);

    // Add orders table
    doc.fontSize(16)
       .font('Helvetica-Bold')
       .text('Detailed Orders')
       .moveDown(0.5);

    if (rentalRequests.length === 0) {
      doc.fontSize(12)
         .font('Helvetica')
         .text('No orders found in the selected date range.')
         .moveDown(1);
    } else {
      // Create table headers
      const tableTop = doc.y;
      let currentY = tableTop;

      // Table headers
      doc.fontSize(10)
         .font('Helvetica-Bold')
         .text('Order ID', 50, currentY)
         .text('Customer', 120, currentY)
         .text('Product', 220, currentY)
         .text('Qty', 320, currentY)
         .text('Amount', 370, currentY)
         .text('Status', 450, currentY)
         .text('Date', 520, currentY);

      currentY += 20;

      // Table content
      doc.fontSize(9)
         .font('Helvetica');

      rentalRequests.forEach((request, index) => {
        if (currentY > 700) { // Check if we need a new page
          doc.addPage();
          currentY = 50;
        }

        const orderId = request._id.toString().slice(-8); // Last 8 characters of order ID
        const customerName = request.customer_id?.name || request.customer_name || 'N/A';
        const customerEmail = request.customer_id?.email || request.customer_email || 'N/A';
        const productName = request.product_id?.name || request.product_name || 'N/A';
        const quantity = request.quantity || 0;
        const amount = request.total_amount || 0;
        const status = request.status || 'N/A';
        const date = new Date(request.createdAt).toLocaleDateString();

        doc.text(orderId, 50, currentY)
           .text(customerName, 120, currentY)
           .text(productName, 220, currentY)
           .text(quantity.toString(), 320, currentY)
           .text(`₹${amount.toFixed(2)}`, 370, currentY)
           .text(status, 450, currentY)
           .text(date, 520, currentY);

        // Add customer email below customer name
        doc.fontSize(8)
           .text(customerEmail, 120, currentY + 12);

        currentY += 25; // Increased spacing to accommodate email
      });
    }

    // Add footer
    doc.fontSize(10)
       .font('Helvetica')
       .text(`Page ${doc.bufferedPageRange().count}`, { align: 'center' });

    // Finalize PDF
    doc.end();

  } catch (error) {
    console.error('Error in generateOrderSummaryPDF:', error);
    res.status(500).json(new apiresponse(500, null, `Error generating PDF: ${error.message}`));
  }
});

// Generate comprehensive customer rental report PDF
const generateCustomerRentalPDF = asynchandler(async (req, res) => {
  try {
    console.log('Starting customer rental PDF generation...');
    const { range = '7d' } = req.body;
    const adminId = req.user._id;
    
    console.log('PDF generation request:', { range, adminId, user: req.user.name });
    
    // Calculate date range
    let startDate = new Date();
    let endDate = new Date();
    
    switch (range) {
      case '7d':
        startDate.setDate(startDate.getDate() - 7);
        break;
      case '30d':
        startDate.setDate(startDate.getDate() - 30);
        break;
      case 'quarter':
        const currentMonth = startDate.getMonth();
        const currentQuarter = Math.floor(currentMonth / 3);
        const previousQuarter = currentQuarter === 0 ? 3 : currentQuarter - 1;
        const previousQuarterStartMonth = previousQuarter * 3;
        startDate.setMonth(previousQuarterStartMonth);
        startDate.setDate(1);
        startDate.setFullYear(startDate.getFullYear() - (previousQuarter === 3 ? 1 : 0));
        endDate = new Date(startDate);
        endDate.setMonth(startDate.getMonth() + 3);
        endDate.setDate(0);
        break;
      case 'year':
        startDate.setFullYear(startDate.getFullYear() - 1);
        startDate.setMonth(0);
        startDate.setDate(1);
        endDate = new Date(startDate);
        endDate.setFullYear(startDate.getFullYear() + 1);
        endDate.setDate(0);
        break;
      default:
        startDate.setDate(startDate.getDate() - 7);
    }

    startDate.setHours(0, 0, 0, 0);
    endDate.setHours(23, 59, 59, 999);

    console.log('Date range calculated:', { startDate, endDate, range });

    // Get all rental requests in the date range with customer and product details
    console.log('Querying rental requests...');
    const rentalRequests = await RentalRequest.find({
      createdAt: { $gte: startDate, $lte: endDate }
    }).populate('customer_id', 'name email phone_number')
      .populate('product_id', 'name category')
      .sort({ 'customer_id.name': 1, createdAt: -1 });

    console.log(`Found ${rentalRequests.length} rental requests`);

    // Group by customer
    const customerGroups = {};
    rentalRequests.forEach(request => {
      const customerName = request.customer_id?.name || request.customer_name || 'Unknown Customer';
      const customerEmail = request.customer_id?.email || request.customer_email || 'N/A';
      
      if (!customerGroups[customerName]) {
        customerGroups[customerName] = {
          email: customerEmail,
          orders: []
        };
      }
      
             customerGroups[customerName].orders.push({
         orderId: request._id.toString().slice(-8), // Last 8 characters of order ID
         productName: request.product_id?.name || request.product_name || 'N/A',
         quantity: request.quantity || 0,
         amount: request.total_amount || 0,
         status: request.status || 'N/A',
         date: new Date(request.createdAt).toLocaleDateString(),
         timestamp: request.createdAt
       });
    });

    console.log(`Grouped into ${Object.keys(customerGroups).length} customers`);

    // Create PDF document
    console.log('Creating PDF document...');
    const doc = new PDFDocument({
      size: 'A4',
      margin: 50
    });

    // Set response headers for PDF download
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="customer-rentals-${range}-${new Date().toISOString().split('T')[0]}.pdf"`);

    // Pipe PDF to response
    doc.pipe(res);

    // Add header
    doc.fontSize(24)
       .font('Helvetica-Bold')
       .text('Customer Rental Report', { align: 'center' })
       .moveDown(0.5);

    doc.fontSize(14)
       .font('Helvetica')
       .text(`Generated for Admin: ${req.user.name}`, { align: 'center' })
       .moveDown(0.5);

    doc.fontSize(12)
       .text(`Date Range: ${startDate.toLocaleDateString()} to ${endDate.toLocaleDateString()}`)
       .text(`Report Period: ${range.toUpperCase()}`)
       .text(`Generated On: ${new Date().toLocaleString()}`)
       .moveDown(1);

    // Add summary
    doc.fontSize(16)
       .font('Helvetica-Bold')
       .text('Summary')
       .moveDown(0.5);

    const totalCustomers = Object.keys(customerGroups).length;
    const totalOrders = rentalRequests.length;
    const totalRevenue = rentalRequests.reduce((sum, req) => sum + (req.total_amount || 0), 0);

    doc.fontSize(12)
       .font('Helvetica')
       .text(`Total Customers: ${totalCustomers}`)
       .text(`Total Orders: ${totalOrders}`)
       .text(`Total Revenue: ₹${totalRevenue.toFixed(2)}`)
       .moveDown(1);

    // Add customer details
    doc.fontSize(16)
       .font('Helvetica-Bold')
       .text('Customer Details')
       .moveDown(0.5);

    Object.keys(customerGroups).forEach((customerName, index) => {
      const customer = customerGroups[customerName];
      
      // Check if we need a new page
      if (doc.y > 600) {
        doc.addPage();
      }

      // Customer header
      doc.fontSize(14)
         .font('Helvetica-Bold')
         .text(`${index + 1}. ${customerName}`)
         .moveDown(0.3);

      doc.fontSize(10)
         .font('Helvetica')
         .text(`Email: ${customer.email}`)
         .text(`Total Orders: ${customer.orders.length}`)
         .moveDown(0.5);

      // Customer's orders table
      if (customer.orders.length > 0) {
                 // Table headers
         doc.fontSize(9)
            .font('Helvetica-Bold')
            .text('Order ID', 60, doc.y)
            .text('Product', 140, doc.y)
            .text('Qty', 240, doc.y)
            .text('Amount', 290, doc.y)
            .text('Status', 360, doc.y)
            .text('Date', 420, doc.y);

        doc.moveDown(0.5);

        // Table content
        doc.fontSize(8)
           .font('Helvetica');

                 customer.orders.forEach((order, orderIndex) => {
           doc.text(order.orderId, 60, doc.y)
              .text(order.productName, 140, doc.y)
              .text(order.quantity.toString(), 240, doc.y)
              .text(`₹${order.amount.toFixed(2)}`, 290, doc.y)
              .text(order.status, 360, doc.y)
              .text(order.date, 420, doc.y);

           doc.moveDown(0.3);
         });
      }

      doc.moveDown(1);
    });

    // Add footer
    doc.fontSize(10)
       .font('Helvetica')
       .text(`Page ${doc.bufferedPageRange().count}`, { align: 'center' });

    // Finalize PDF
    console.log('Finalizing PDF...');
    doc.end();
    console.log('PDF generation completed successfully');

  } catch (error) {
    console.error('Error in generateCustomerRentalPDF:', error);
    console.error('Error stack:', error.stack);
    res.status(500).json(new apiresponse(500, null, `Error generating PDF: ${error.message}`));
  }
});

// Get order summary report with date/time and user details (legacy function)
const getOrderSummary = asynchandler(async (req, res) => {
  try {
    const { period = 'last_30_days' } = req.query;
    
    let startDate = new Date();
    let endDate = new Date();
    
    // Calculate date range based on period
    switch (period) {
      case 'last_7_days':
        startDate.setDate(startDate.getDate() - 7);
        break;
      case 'last_30_days':
        startDate.setDate(startDate.getDate() - 30);
        break;
      case 'last_quarter':
        startDate.setMonth(startDate.getMonth() - 3);
        break;
      case 'last_year':
        startDate.setFullYear(startDate.getFullYear() - 1);
        break;
      default:
        startDate.setDate(startDate.getDate() - 30);
    }

    console.log('Date range:', { startDate, endDate, period });

    // Get rental requests in the period with user details
    const rentalRequests = await RentalRequest.find({
      createdAt: { $gte: startDate, $lte: endDate }
    }).populate('customer_id', 'name email phone_number');

    console.log('Found rental requests:', rentalRequests.length);

  // Format orders with detailed information
  const orderSummary = rentalRequests.map(rental => {
    const customer = rental.customer_id;
    const orderDate = new Date(rental.createdAt);
    
    return {
      orderId: rental._id,
      customerName: customer ? customer.name : rental.customer_name,
      customerEmail: customer ? customer.email : rental.customer_email,
      customerPhone: customer ? customer.phone_number : 'N/A',
      productName: rental.product_name,
      quantity: rental.quantity,
      totalAmount: rental.total_amount,
      status: rental.status,
      paymentStatus: rental.payment_status,
      orderDate: orderDate.toLocaleDateString('en-IN'),
      orderTime: orderDate.toLocaleTimeString('en-IN'),
      orderDateTime: orderDate.toISOString(),
      rentalPeriod: {
        startDate: rental.rental_period?.start_date ? new Date(rental.rental_period.start_date).toLocaleDateString('en-IN') : 'N/A',
        endDate: rental.rental_period?.end_date ? new Date(rental.rental_period.end_date).toLocaleDateString('en-IN') : 'N/A',
        duration: `${rental.rental_period?.duration_value || 0} ${rental.rental_period?.duration_type || 'days'}`
      },
      pickupAddress: rental.pickup_address,
      deliveryAddress: rental.delivery_address
    };
  });

  // Sort by order date (newest first)
  orderSummary.sort((a, b) => new Date(b.orderDateTime) - new Date(a.orderDateTime));

  // Group by date for summary
  const ordersByDate = {};
  orderSummary.forEach(order => {
    const dateKey = order.orderDate;
    if (!ordersByDate[dateKey]) {
      ordersByDate[dateKey] = {
        date: dateKey,
        totalOrders: 0,
        totalRevenue: 0,
        orders: []
      };
    }
    ordersByDate[dateKey].totalOrders++;
    ordersByDate[dateKey].totalRevenue += order.totalAmount;
    ordersByDate[dateKey].orders.push(order);
  });

  // Convert to array and sort by date
  const datewiseSummary = Object.values(ordersByDate).sort((a, b) => 
    new Date(b.date.split('/').reverse().join('-')) - new Date(a.date.split('/').reverse().join('-'))
  );

  // Calculate overall summary
  const totalOrders = orderSummary.length;
  const totalRevenue = orderSummary.reduce((sum, order) => sum + order.totalAmount, 0);
  const pendingOrders = orderSummary.filter(order => order.status === 'pending').length;
  const approvedOrders = orderSummary.filter(order => order.status === 'approved').length;
  const completedOrders = orderSummary.filter(order => order.status === 'completed').length;

  const report = {
    period,
    dateRange: { 
      start: startDate.toLocaleDateString('en-IN'),
      end: endDate.toLocaleDateString('en-IN')
    },
    summary: {
      totalOrders,
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      pendingOrders,
      approvedOrders,
      completedOrders
    },
    datewiseSummary,
    orderDetails: orderSummary,
    generatedAt: new Date().toLocaleString('en-IN')
  };

    res.status(200).json(new apiresponse(200, report, "Order summary report generated successfully"));
  } catch (error) {
    console.error('Error in getOrderSummary:', error);
    res.status(500).json(new apiresponse(500, null, `Error generating report: ${error.message}`));
  }
});

// Get comprehensive dashboard report (simplified)
const getDashboardReport = asynchandler(async (req, res) => {
  try {
    // Get quick stats for dashboard
    const totalProducts = await Product.countDocuments();
    const totalCustomers = await User.countDocuments({ role: 'customer' });
    const totalRentals = await RentalRequest.countDocuments();
    const activeRentals = await RentalRequest.countDocuments({ 
      status: { $in: ['approved', 'completed'] },
      payment_status: 'paid'
    });
    
    // Get recent orders
    const recentOrders = await RentalRequest.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('customer_id', 'name email')
      .select('customer_id customer_name product_name total_amount status createdAt');

    const report = {
      summary: {
        totalProducts,
        totalCustomers,
        totalRentals,
        activeRentals
      },
      recentOrders: recentOrders.map(order => ({
        customerName: order.customer_id?.name || order.customer_name,
        customerEmail: order.customer_id?.email || 'N/A',
        productName: order.product_name,
        totalAmount: order.total_amount,
        status: order.status,
        createdAt: order.createdAt
      })),
      generatedAt: new Date()
    };

    res.status(200).json(new apiresponse(200, report, "Dashboard report generated successfully"));
  } catch (error) {
    console.error('Error in getDashboardReport:', error);
    res.status(500).json(new apiresponse(500, null, `Error generating dashboard report: ${error.message}`));
  }
});

export {
  getOrderSummary,
  getDashboardReport,
  getOrderSummaryReport,
  generateOrderSummaryPDF,
  generateCustomerRentalPDF
};
