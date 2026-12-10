// Simple barcode generator - returns barcode data
// For production, consider using: https://github.com/jbstewart/bwip-js or jsbarcode

const generateBarcodeString = (data) => {
    // Generate a simple CODE128 style barcode pattern
    // This is a simplified version - for production use bwip-js
    return `BARCODE_${data.substring(0, 4).toUpperCase()}${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
};

const generateBarcodeDataURL = async (data) => {
    try {
        // For now, return a simple barcode representation
        // In production, use bwip-js or similar library to generate actual barcode images
        const barcodeValue = generateBarcodeString(data);

        return {
            success: true,
            barcodeValue: barcodeValue,
            data: data,
        };
    } catch (error) {
        console.error('Error generating barcode:', error.message);
        return null;
    }
};

const generateBarcode = async (data) => {
    try {
        return generateBarcodeDataURL(data);
    } catch (error) {
        console.error('Barcode generation error:', error.message);
        return null;
    }
};

module.exports = {
    generateBarcode,
    generateBarcodeDataURL,
    generateBarcodeString,
};
