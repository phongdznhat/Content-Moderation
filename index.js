const axios = require('axios');

// Thay thế bằng Access Token thực tế của bạn
const ACCESS_TOKEN = 'YOUR_ACCESS_TOKEN'; 
const url = `https://graph.facebook.com/v20.0/me?fields=id,name&access_token=${ACCESS_TOKEN}`;

// Hàm gọi API
async function getFacebookData() {
    try {
        const response = await axios.get(url);
        console.log('Dữ liệu lấy được từ Facebook:');
        console.log(response.data);
    } catch (error) {
        console.error('Lỗi khi gọi API:', error.response ? error.response.data : error.message);
    }
}

getFacebookData();