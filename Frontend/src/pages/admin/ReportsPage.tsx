import React, { useState, useEffect } from 'react';
import Layout from '../../components/Layout';
import { Download, FileText, Calendar, Users, Loader2, FileDown, TrendingUp, Package, UserCheck, Clock, AlertCircle } from 'lucide-react';
import { useNotification } from '../../context/NotificationContext';



interface DashboardData {
  summary: {
    totalProducts: number;
    totalCustomers: number;
    totalRentals: number;
    activeRentals: number;
  };
  recentOrders: Array<{
    customerName: string;
    customerEmail: string;
    productName: string;
    totalAmount: number;
    status: string;
    createdAt: string;
  }>;
}

// New interfaces for the enhanced Order Summary Report
interface OrderSummaryReport {
  summary: {
    totalOrders: number;
    totalRevenue: number;
    avgOrderValue: number;
    activeRentals: number;
    pendingOrders: number;
  };
  byStatus: { [key: string]: number };
  topProducts: Array<{
    productId: string;
    name: string;
    ordersCount: number;
    totalAmount: number;
  }>;
  topCustomers: Array<{
    customerId: string;
    name: string;
    totalAmount: number;
  }>;
  orders: Array<{
    orderId: string;
    customerName: string;
    customerEmail: string;
    productName: string;
    quantity: number;
    totalAmount: number;
    status: string;
    paymentStatus: string;
    createdAt: string;
    rentalPeriod: any;
    pickupAddress: string;
    deliveryAddress: string;
  }>;
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
  dateRange: {
    start: string;
    end: string;
    range: string;
  };
}

const ReportsPage: React.FC = () => {
  const { addNotification } = useNotification();
  const [selectedPeriod, setSelectedPeriod] = useState('7d');
  const [loading, setLoading] = useState(false);
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);

  const [orderSummaryReport, setOrderSummaryReport] = useState<OrderSummaryReport | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  // Fetch dashboard data on component mount
  useEffect(() => {
    fetchDashboardData();
  }, []);

  // Fetch order summary report when period changes
  useEffect(() => {
    if (selectedPeriod) {
      fetchOrderSummaryReport();
    }
  }, [selectedPeriod, currentPage]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/v1/reports/dashboard', {
        credentials: 'include'
      });
      
      if (response.ok) {
        const data = await response.json();
        setDashboardData(data.data);
      } else {
        console.error('Failed to fetch dashboard data');
      }
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchOrderSummaryReport = async () => {
    try {
      setLoading(true);
      
      const response = await fetch(`/api/v1/reports/admin/order-summary?range=${selectedPeriod}&page=${currentPage}&pageSize=25`, {
        credentials: 'include'
      });
      
      if (response.ok) {
        const data = await response.json();
        setOrderSummaryReport(data.data);
      } else {
        console.error('Failed to fetch order summary report');
        addNotification({
          type: 'error',
          title: 'Error',
          message: 'Failed to fetch order summary report'
        });
      }
    } catch (error) {
      console.error('Error fetching order summary report:', error);
      addNotification({
        type: 'error',
        title: 'Error',
        message: 'Error fetching order summary report'
      });
    } finally {
      setLoading(false);
    }
  };



  const handleDownloadPDF = async () => {
    try {
      setLoading(true);
      
      const response = await fetch('/api/v1/reports/admin/order-summary/pdf', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          range: selectedPeriod,
          includeDetails: true,
          page: currentPage,
          pageSize: 25
        })
      });
      
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `order-summary-${selectedPeriod}.pdf`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        
        addNotification({
          type: 'success',
          title: 'Success',
          message: 'Order summary PDF generated successfully'
        });
      } else {
        console.error('Failed to generate PDF');
        addNotification({
          type: 'error',
          title: 'Error',
          message: 'Failed to generate PDF report'
        });
      }
    } catch (error) {
      console.error('Error generating PDF:', error);
      addNotification({
        type: 'error',
        title: 'Error',
        message: 'Error generating PDF report'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadCustomerRentalPDF = async () => {
    try {
      setLoading(true);
      
      console.log('Sending customer rental PDF request...');
      const response = await fetch('/api/v1/reports/admin/customer-rentals/pdf', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          range: selectedPeriod
        })
      });
      
      console.log('Response status:', response.status);
      console.log('Response headers:', response.headers);
      
      if (response.ok) {
        console.log('PDF generated successfully, downloading...');
        const blob = await response.blob();
        console.log('Blob size:', blob.size);
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `customer-rentals-${selectedPeriod}.pdf`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        console.log('PDF download completed');
        
        addNotification({
          type: 'success',
          title: 'Success',
          message: 'Customer rental PDF generated successfully'
        });
      } else {
        const errorText = await response.text();
        console.error('Failed to generate customer rental PDF:', response.status, errorText);
        addNotification({
          type: 'error',
          title: 'Error',
          message: `Failed to generate customer rental PDF report: ${response.status} - ${errorText}`
        });
      }
    } catch (error) {
      console.error('Error generating customer rental PDF:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      addNotification({
        type: 'error',
        title: 'Error',
        message: `Error generating customer rental PDF report: ${errorMessage}`
        });
    } finally {
      setLoading(false);
    }
  };








  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR'
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'pending':
        return 'text-yellow-400';
      case 'approved':
        return 'text-blue-400';
      case 'completed':
        return 'text-green-400';
      case 'cancelled':
        return 'text-red-400';
      default:
        return 'text-gray-400';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status.toLowerCase()) {
      case 'pending':
        return <Clock className="w-4 h-4" />;
      case 'approved':
        return <UserCheck className="w-4 h-4" />;
      case 'completed':
        return <Package className="w-4 h-4" />;
      case 'cancelled':
        return <AlertCircle className="w-4 h-4" />;
      default:
        return <Clock className="w-4 h-4" />;
    }
  };

  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
  };

  // const getStatusIcon = (status: string) => {
  //   switch (status.toLowerCase()) {
  //     case 'pending':
  //       return <Clock className="w-4 h-4" />;
  //     case 'approved':
  //       return <UserCheck className="w-4 h-4" />;
  //     case 'completed':
  //       return <Package className="w-4 h-4" />;
  //     case 'cancelled':
  //       return <AlertCircle className="w-4 h-4" />;
  //     default:
  //       return <Clock className="w-4 h-4" />;
  //   }
  // };

  // const handlePageChange = (newPage: number) => {
  //   setCurrentPage(newPage);
  // };

  return (
    <Layout title="Reports & Analytics" showTabs={true} activeTab="reporting">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h2 className="text-2xl font-bold text-zinc-500">Order Summary Reports</h2>
            <p className="text-gray-400">Generate detailed order summaries with customer and rental information</p>
          </div>
        </div>

        {/* Quick Stats from Dashboard */}
        {dashboardData && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-zinc-800 border border-zinc-600 rounded-lg p-6">
              <div className="flex items-center justify-between mb-2">
                <span className="text-zinc-400 text-sm">Total Products</span>
                <Package className="w-5 h-5 text-zinc-400" />
              </div>
              <p className="text-2xl font-bold text-white">{dashboardData.summary.totalProducts}</p>
            </div>
            <div className="bg-zinc-800 border border-zinc-600 rounded-lg p-6">
              <div className="flex items-center justify-between mb-2">
                <span className="text-zinc-400 text-sm">Total Customers</span>
                <Users className="w-5 h-5 text-zinc-400" />
              </div>
              <p className="text-2xl font-bold text-white">{dashboardData.summary.totalCustomers}</p>
            </div>
            <div className="bg-zinc-800 border border-zinc-600 rounded-lg p-6">
              <div className="flex items-center justify-between mb-2">
                <span className="text-zinc-400 text-sm">Total Rentals</span>
                <FileText className="w-5 h-5 text-zinc-400" />
              </div>
              <p className="text-2xl font-bold text-white">{dashboardData.summary.totalRentals}</p>
            </div>
            <div className="bg-zinc-800 border border-zinc-600 rounded-lg p-6">
              <div className="flex items-center justify-between mb-2">
                <span className="text-zinc-400 text-sm">Active Rentals</span>
                <TrendingUp className="w-5 h-5 text-zinc-400" />
              </div>
              <p className="text-2xl font-bold text-white">{dashboardData.summary.activeRentals}</p>
            </div>
          </div>
        )}

        {/* Enhanced Order Summary Report */}
        <div className="bg-zinc-800 border border-zinc-600 rounded-lg p-6">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
            <div>
              <h3 className="text-xl font-semibold text-white">Order Summary Report</h3>
              <p className="text-zinc-400">Generate comprehensive order analytics and insights</p>
            </div>
            <div className="flex items-center gap-3">
              <select
                value={selectedPeriod}
                onChange={(e) => setSelectedPeriod(e.target.value)}
                className="px-4 py-2 bg-zinc-900 border border-zinc-600 rounded-lg text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="7d">Last 7 Days</option>
                <option value="30d">Last 30 Days</option>
                <option value="quarter">Last Quarter</option>
                <option value="year">Last Year</option>
              </select>
              <button
                onClick={handleDownloadPDF}
                disabled={loading || !orderSummaryReport}
                className="px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {loading ? (
                  <Loader2 className="animate-spin" size={16} />
                ) : (
                  <FileDown size={16} />
                )}
                <span>Generate Order PDF</span>
              </button>
              <button
                onClick={handleDownloadCustomerRentalPDF}
                disabled={loading}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {loading ? (
                  <Loader2 className="animate-spin" size={16} />
                ) : (
                  <FileDown size={16} />
                )}
                <span>Generate Customer Rental PDF</span>
              </button>
            </div>
          </div>

          {/* Summary Metrics */}
          {orderSummaryReport && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
                <div className="bg-zinc-700 p-4 rounded-lg text-center">
                  <p className="text-zinc-400 text-sm">Total Orders</p>
                  <p className="text-2xl font-bold text-white">{orderSummaryReport.summary.totalOrders}</p>
                </div>
                <div className="bg-zinc-700 p-4 rounded-lg text-center">
                  <p className="text-zinc-400 text-sm">Total Revenue</p>
                  <p className="text-emerald-400 text-2xl font-bold">{formatCurrency(orderSummaryReport.summary.totalRevenue)}</p>
                </div>
                <div className="bg-zinc-700 p-4 rounded-lg text-center">
                  <p className="text-zinc-400 text-sm">Avg Order Value</p>
                  <p className="text-blue-400 text-2xl font-bold">{formatCurrency(orderSummaryReport.summary.avgOrderValue)}</p>
                </div>
                <div className="bg-zinc-700 p-4 rounded-lg text-center">
                  <p className="text-zinc-400 text-sm">Active Rentals</p>
                  <p className="text-green-400 text-2xl font-bold">{orderSummaryReport.summary.activeRentals}</p>
                </div>
                <div className="bg-zinc-700 p-4 rounded-lg text-center">
                  <p className="text-zinc-400 text-sm">Pending Orders</p>
                  <p className="text-yellow-400 text-2xl font-bold">{orderSummaryReport.summary.pendingOrders}</p>
                </div>
              </div>

              {/* Status Breakdown */}
              <div className="mb-6">
                <h4 className="text-lg font-semibold text-white mb-4">Orders by Status</h4>
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
                  {Object.entries(orderSummaryReport.byStatus).map(([status, count]) => (
                    <div key={status} className="bg-zinc-700 p-3 rounded-lg text-center">
                      <p className="text-zinc-400 text-xs capitalize">{status}</p>
                      <p className={`text-xl font-bold ${getStatusColor(status)}`}>{count}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Top Products and Customers */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                {/* Top Products */}
                <div className="bg-zinc-700 p-4 rounded-lg">
                  <h4 className="text-lg font-semibold text-white mb-3">Top 5 Products</h4>
                  <div className="space-y-2">
                    {orderSummaryReport.topProducts.map((product, index) => (
                      <div key={product.productId} className="flex justify-between items-center p-2 bg-zinc-600 rounded">
                        <div className="flex items-center gap-2">
                          <span className="text-zinc-400 text-sm">#{index + 1}</span>
                          <span className="text-white font-medium">{product.name}</span>
                        </div>
                        <div className="text-right">
                          <p className="text-emerald-400 font-semibold">{product.ordersCount} orders</p>
                          <p className="text-zinc-300 text-sm">{formatCurrency(product.totalAmount)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Top Customers */}
                <div className="bg-zinc-700 p-4 rounded-lg">
                  <h4 className="text-lg font-semibold text-white mb-3">Top 5 Customers</h4>
                  <div className="space-y-2">
                    {orderSummaryReport.topCustomers.map((customer, index) => (
                      <div key={customer.customerId} className="flex justify-between items-center p-2 bg-zinc-600 rounded">
                        <div className="flex items-center gap-2">
                          <span className="text-zinc-400 text-sm">#{index + 1}</span>
                          <span className="text-white font-medium">{customer.name}</span>
                        </div>
                        <div className="text-right">
                          <p className="text-emerald-400 font-semibold">{formatCurrency(customer.totalAmount)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Orders Table */}
              <div className="mb-6">
                <h4 className="text-lg font-semibold text-white mb-4">Orders List</h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-zinc-600">
                        <th className="text-left p-2 text-zinc-300">Order ID</th>
                        <th className="text-left p-2 text-zinc-300">Customer</th>
                        <th className="text-left p-2 text-zinc-300">Product</th>
                        <th className="text-left p-2 text-zinc-300">Status</th>
                        <th className="text-left p-2 text-zinc-300">Amount</th>
                        <th className="text-left p-2 text-zinc-300">Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orderSummaryReport.orders.map((order) => (
                        <tr key={order.orderId} className="border-b border-zinc-700 hover:bg-zinc-700">
                          <td className="p-2 text-white font-mono text-xs">{order.orderId.slice(-8)}</td>
                          <td className="p-2">
                            <div>
                              <p className="text-white font-medium">{order.customerName}</p>
                              <p className="text-zinc-400 text-xs">{order.customerEmail}</p>
                            </div>
                          </td>
                          <td className="p-2">
                            <div>
                              <p className="text-white">{order.productName}</p>
                              <p className="text-zinc-400 text-xs">Qty: {order.quantity}</p>
                            </div>
                          </td>
                          <td className="p-2">
                            <div className="flex items-center gap-2">
                              {getStatusIcon(order.status)}
                              <span className={`capitalize ${getStatusColor(order.status)}`}>
                                {order.status}
                              </span>
                            </div>
                          </td>
                          <td className="p-2 text-emerald-400 font-semibold">
                            {formatCurrency(order.totalAmount)}
                          </td>
                          <td className="p-2 text-zinc-300 text-xs">
                            {formatDate(order.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {orderSummaryReport.meta.totalPages > 1 && (
                  <div className="flex justify-center items-center gap-2 mt-4">
                    <button
                      onClick={() => handlePageChange(currentPage - 1)}
                      disabled={currentPage === 1}
                      className="px-3 py-1 bg-zinc-700 text-white rounded disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Previous
                    </button>
                    <span className="text-zinc-300">
                      Page {currentPage} of {orderSummaryReport.meta.totalPages}
                    </span>
                    <button
                      onClick={() => handlePageChange(currentPage + 1)}
                      disabled={currentPage === orderSummaryReport.meta.totalPages}
                      className="px-3 py-1 bg-zinc-700 text-white rounded disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>




      </div>
    </Layout>
  );
};

export default ReportsPage;