const twilio = require('twilio');

let client = null;

// Initialize Twilio if credentials are available
if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
    client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
}

const sendSMS = async (phoneNumber, message, countryCode = '+91') => {
    try {
        if (!client || !process.env.TWILIO_PHONE_NUMBER) {
            console.log('SMS service not configured. Set TWILIO credentials in .env');
            return { success: false, message: 'SMS service not configured' };
        }

        // Format phone number if needed (add country code)
        const formattedPhone = phoneNumber.startsWith('+') ? phoneNumber : `${countryCode}${phoneNumber}`;

        const sms = await client.messages.create({
            body: message,
            from: process.env.TWILIO_PHONE_NUMBER,
            to: formattedPhone,
        });

        console.log('SMS sent:', sms.sid);
        return { success: true, message: 'SMS sent successfully', data: sms };
    } catch (error) {
        console.error('SMS service error:', error.message);
        return { success: false, message: error.message };
    }
};

const sendSaleSMS = async (phoneNumber, billNumber, totalAmount, settings = {}) => {
    try {
        const currency = settings.currency || 'INR';
        const countryCode = settings.countryCode || '+91';
        const pharmacyName = settings.pharmacyName || 'Pharmacy';
        const message = `Thank you for shopping at ${pharmacyName}! Bill #${billNumber}, Total: ${currency} ${Number(totalAmount || 0).toFixed(
            2
        )}. Visit us again!`;
        return await sendSMS(phoneNumber, message, countryCode);
    } catch (error) {
        console.error('Error sending sale SMS:', error.message);
        return { success: false, message: error.message };
    }
};

const sendLowStockSMS = async (phoneNumber, medicineName, quantity) => {
    try {
        const message = `Alert: ${medicineName} stock is low (${quantity} units). Please reorder.`;
        return await sendSMS(phoneNumber, message);
    } catch (error) {
        console.error('Error sending low stock SMS:', error.message);
        return { success: false, message: error.message };
    }
};

module.exports = {
    sendSMS,
    sendSaleSMS,
    sendLowStockSMS,
};
