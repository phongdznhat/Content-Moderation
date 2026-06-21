// Tạo UI
const displayContainer = document.createElement('div');
displayContainer.id = 'fb-scraper-ui';
Object.assign(displayContainer.style, {
    position: 'fixed', bottom: '20px', right: '20px', width: '380px',
    backgroundColor: 'rgba(20, 20, 20, 0.95)', color: '#fff', overflowY: 'auto',
    padding: '15px', zIndex: '999999', borderRadius: '8px',
    fontFamily: 'Arial, sans-serif', fontSize: '13px',
    boxShadow: '0 4px 12px rgba(0,0,0,0.5)', border: '1px solid #555', maxHeight: '550px'
});

displayContainer.innerHTML = `
    <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #555; padding-bottom: 10px; margin-bottom: 10px;">
        <h3 style="margin: 0; font-size: 15px; color: #4CAF50;">✅ Data Bảng Tin & Cmt</h3>
        <button id="close-btn" style="background: #E53935; color: white; border: none; border-radius: 4px; cursor: pointer; padding: 5px 10px; font-weight: bold;">Dừng Tool</button>
    </div>
    <div style="font-size: 12px; line-height: 1.45; color: #BDBDBD;">
        Kết quả Sạch/Không sạch được chèn trực tiếp cạnh tên.<br>
        <i>👉 Luồng dữ liệu đang chạy trong F12!</i>
    </div>
`;
document.body.appendChild(displayContainer);

const processedPosts = new WeakSet();
const pendingPosts = new WeakSet();

// Hàm chèn chữ - Đã fix để chèn liền kề (inline)
function renderInlineResult(targetNode, data, isComment = false) {
    // console.log('ok',data)
    if (!targetNode) return;

    // Kiểm tra xem đã chèn chưa, nếu có rồi thì thôi (tránh chèn 2 lần)
    if (targetNode.nextElementSibling && targetNode.nextElementSibling.classList.contains('my-result-label')) {
        return;
    }

    const resultSpan = document.createElement('span');
    resultSpan.className = 'my-result-label';
    resultSpan.style.marginLeft = '6px';
    resultSpan.style.fontSize = isComment ? '12px' : '13px';
    resultSpan.style.fontWeight = 'bold';
    resultSpan.style.padding = '2px 5px';
    resultSpan.style.borderRadius = '4px';

    if (data.safe) {
        resultSpan.textContent = ' Sạch';
        resultSpan.style.color = '#4CAF50';
    } else {
        resultSpan.textContent = ` Không sạch`;
        resultSpan.style.color = '#FF5252';
    }

    // Chèn liền kề sau thẻ tên
    targetNode.insertAdjacentElement('afterend', resultSpan);
}

// Xử lý chung gọi API
function processItem(element, type, authorName, contentText, targetNode) {
    // Đề phòng truyền biến rỗng sinh lỗi ReferenceError
    if (!authorName || !contentText) return;

    pendingPosts.add(element);
    console.log(`\n${type === 'BÀI VIẾT' ? '🔍' : '💬'} [PHÁT HIỆN ${type} MỚI]`);
    console.log(`👤 Tác giả: ${authorName}`);
    console.log(`📝 Nội dung: ${contentText.substring(0, 100)}${contentText.length > 100 ? '...' : ''}`);

    // Gửi qua background.js để né lỗi CORS
    chrome.runtime.sendMessage(
    { action: 'analyze', text: contentText },
    response => {
        pendingPosts.delete(element);

        if (chrome.runtime.lastError || !response || !response.ok) {
            processedPosts.add(element);
            return;
        }

        // Lấy đúng object chứa dữ liệu từ background trả về
        const apiData = response.data;

        // Dựa vào cấu trúc JSON của bạn, ta check thẳng biến verdict hoặc safe
        const isSafe = (apiData.safe === true) || (apiData.verdict === "SAFE");

        // Gán chữ hiển thị
        const verdictText = isSafe ? "✅ SẠCH" : `⚠️ KHÔNG SẠCH`;
        
        console.log(`📊 Đánh giá: ${verdictText}`);
        console.log(`-------------------------------------------------`);

        renderInlineResult(targetNode, apiData, type === 'BÌNH LUẬN');
        processedPosts.add(element);
    }
);
}

// Hàm quét
function scanFacebookFeed() {
    // === QUÉT BÀI VIẾT ===
    const posts = document.querySelectorAll('div[aria-posinset]');
    posts.forEach(post => {
        if (processedPosts.has(post) || pendingPosts.has(post)) return;

        const authorNode = post.querySelector('[data-ad-rendering-role="profile_name"]');
        if (!authorNode) return;

        let authorName = authorNode.innerText.replace(/\n/g, ' ').split('·')[0].replace('Theo dõi', '').trim();
        const contentNode = post.querySelector('[data-ad-rendering-role="story_message"], [data-ad-comet-preview="message"]');
        let contentText = contentNode ? contentNode.innerText.trim() : '';

        if (!authorName || !contentText) return;

        const targetNode = post.querySelector('.xdj266r.x14z9mp.xat24cr.x1lziwak.x1vvkbs');
        processItem(post, 'BÀI VIẾT', authorName, contentText, targetNode);
    });

    // === QUÉT BÌNH LUẬN ===
    const comments = document.querySelectorAll('ul > li, div[role="article"]:not([aria-posinset])');
    
    comments.forEach(comment => {
        if (processedPosts.has(comment) || pendingPosts.has(comment)) return;

        // Bắt đích danh thẻ inline (span) chứa chữ tên tác giả để chèn nối đuôi
        const authorNodes = comment.querySelectorAll('span[dir="auto"], a[role="link"]');
        let authorName = '';
        let targetNodeForName = null;

        for (let node of authorNodes) {
            let text = node.innerText.trim();
            if (text && text.length > 1 && !['Thích', 'Phản hồi', 'Chia sẻ'].includes(text)) {
                // Kiểm tra xem thẻ này có thực sự là chữ thuần không (tránh thẻ cha to đùng)
                if (node.children.length === 0 || (node.children.length === 1 && node.children[0].tagName === 'SPAN')) {
                    authorName = text;
                    targetNodeForName = node; // Nhắm đúng thẻ bé nhất chứa tên
                    break;
                }
            }
        }

        if (!authorName) return;

        // Bắt nội dung
        const textNodes = comment.querySelectorAll('div[dir="auto"]');
        let contentText = '';
        
        for (let node of textNodes) {
            let text = node.innerText.trim();
            if (text && text !== authorName && !['Thích', 'Phản hồi', 'Chia sẻ'].includes(text) && !text.match(/^[0-9]+ (phút|giờ|ngày|tuần|năm)/)) {
                if (text.length >= 2) {
                    contentText = text;
                    break; 
                }
            }
        }

        if (!contentText) return;

        processItem(comment, 'BÌNH LUẬN', authorName, contentText, targetNodeForName);
    });
}

const scannerInterval = setInterval(scanFacebookFeed, 1500);

document.getElementById('close-btn').addEventListener('click', () => {
    clearInterval(scannerInterval);
    displayContainer.remove();
});