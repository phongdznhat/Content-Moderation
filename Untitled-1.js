// 1. Tạo giao diện (UI) hiển thị nổi trên màn hình
const displayContainer = document.createElement('div');
displayContainer.id = 'fb-scraper-ui';
Object.assign(displayContainer.style, {
    position: 'fixed', bottom: '20px', right: '20px', width: '380px', height: '550px',
    backgroundColor: 'rgba(20, 20, 20, 0.95)', color: '#fff', overflowY: 'scroll',
    padding: '15px', zIndex: '999999', borderRadius: '8px', fontFamily: 'Arial, sans-serif',
    fontSize: '13px', boxShadow: '0 4px 12px rgba(0,0,0,0.5)', border: '1px solid #555'
});

displayContainer.innerHTML = `
    <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #555; padding-bottom: 10px; margin-bottom: 10px;">
        <h3 style="margin: 0; font-size: 15px; color: #4CAF50;">✅ Data Bảng Tin</h3>
        <button id="close-btn" style="background: #E53935; color: white; border: none; border-radius: 4px; cursor: pointer; padding: 5px 10px; font-weight: bold;">Dừng Tool</button>
    </div>
    <div id="posts-content"></div>
`;
document.body.appendChild(displayContainer);

const contentArea = document.getElementById('posts-content');
const seenPosts = new Set(); // Bộ nhớ chống trùng lặp

// 2. Hàm quét và bóc tách dữ liệu
function scanFacebookFeed() {
    // Lấy tất cả các thẻ đại diện cho bài viết (theo cấu trúc bạn cung cấp)
    const posts = document.querySelectorAll('div[aria-posinset]');

    posts.forEach(post => {
        // Tìm Tên tác giả
        const authorNode = post.querySelector('[data-ad-rendering-role="profile_name"]');
        if (!authorNode) return; // Nếu không có tên tác giả thì bỏ qua (có thể là quảng cáo hoặc khung trống)

        let authorName = authorNode.innerText.replace(/\n/g, ' ').trim();
        // Lọc bỏ chữ rác như " · Theo dõi" bị dính vào tên
        authorName = authorName.split('·')[0].replace('Theo dõi', '').trim();

        // Tìm nội dung bài viết
        const contentNode = post.querySelector('[data-ad-rendering-role="story_message"], [data-ad-comet-preview="message"]');
        let contentText = contentNode ? contentNode.innerText.trim() : '';

        // Xử lý trường hợp bài viết chỉ đăng ảnh/video mà không ghi chữ
        if (contentText === '') {
            contentText = '[Chỉ có hình ảnh/Video hoặc không có nội dung chữ]';
        }

        // Tạo một ID duy nhất để phân biệt bài này với bài khác
        const uniqueKey = authorName + " | " + contentText.substring(0, 30);

        // Kiểm tra xem bài này đã lấy chưa
        // if (!seenPosts.has(uniqueKey)) {
        //     seenPosts.add(uniqueKey);

        //     // In ra Console để theo dõi
        //     console.log(`👤: ${authorName}`);
        //     console.log(`📝: ${contentText.substring(0, 50)}...`);
            
        //     // Đẩy ra giao diện trên màn hình
        //     const postDiv = document.createElement('div');
        //     //
        //     postDiv.style.borderBottom = '1px solid #444';
        //     postDiv.style.marginBottom = '12px';
        //     postDiv.style.paddingBottom = '12px';
            
        //     postDiv.innerHTML = `
        //         <strong style="color: #64B5F6; font-size: 14px;">${authorName}</strong>
        //         <div style="margin-top: 6px; white-space: pre-wrap; line-height: 1.5; color: #E0E0E0;">${contentText}</div>
        //     `;
        //     contentArea.appendChild(postDiv);
            
        //     // Luôn cuộn xuống dưới cùng để thấy bài mới nhất
        //     displayContainer.scrollTop = displayContainer.scrollHeight;
        // }


        // lan2
        if (!seenPosts.has(uniqueKey)) {
    seenPosts.add(uniqueKey);

    fetch("http://127.0.0.1:8000/analyze", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            text: contentText
        })
    })
    .then(res => res.json())
    .then(data => {

        console.log(`👤: ${authorName}`);
        console.log(`📝: ${contentText.substring(0, 50)}...`);
        console.log("Kết quả:", data.verdict);

        const postDiv = document.createElement('div');
        postDiv.style.borderBottom = '1px solid #444';
        postDiv.style.marginBottom = '12px';
        postDiv.style.paddingBottom = '12px';

        postDiv.innerHTML = `
            <strong style="color:#64B5F6">
                ${authorName}
            </strong>

            <div style="
                margin-top:6px;
                white-space:pre-wrap;
                color:#E0E0E0;
            ">
                ${contentText}
            </div>

            <div style="
                margin-top:8px;
                color:${data.safe ? '#4CAF50' : '#FF5252'};
                font-weight:bold;
            ">
                ${data.verdict}
            </div>

            <div>
                Toxic: ${data.toxic.label}
            </div>

            <div>
                Spam: ${data.spam.label}
            </div>
        `;

        contentArea.appendChild(postDiv);

        displayContainer.scrollTop =
            displayContainer.scrollHeight;
    })
    .catch(err => {
        console.error("API Error:", err);
    });
}

//  
    });
}

// 3. Khởi chạy quét lặp lại mỗi 1.5 giây
const scannerInterval = setInterval(scanFacebookFeed, 1500);
console.log("👀 Bắt đầu quét... Hãy từ từ cuộn chuột xuống để tool lấy dữ liệu nhé!");

// 4. Xử lý nút Dừng
document.getElementById('close-btn').addEventListener('click', () => {
    clearInterval(scannerInterval); // Dừng vòng lặp
    displayContainer.remove();      // Xóa giao diện
    console.log("🛑 Đã dừng lấy dữ liệu.");
});