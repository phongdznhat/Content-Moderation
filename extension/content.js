// 1. Tạo giao diện (UI) hiển thị nổi trên màn hình
const displayContainer = document.createElement('div');
displayContainer.id = 'fb-scraper-ui';
Object.assign(displayContainer.style, {
    position: 'fixed',
    bottom: '20px',
    right: '20px',
    width: '380px',
    backgroundColor: 'rgba(20, 20, 20, 0.95)',
    color: '#fff',
    overflowY: 'auto',
    padding: '15px',
    zIndex: '999999',
    borderRadius: '8px',
    fontFamily: 'Arial, sans-serif',
    fontSize: '13px',
    boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
    border: '1px solid #555',
    maxHeight: '550px'
});

displayContainer.innerHTML = `
    <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #555; padding-bottom: 10px; margin-bottom: 10px;">
        <h3 style="margin: 0; font-size: 15px; color: #4CAF50;">✅ Data Bảng Tin</h3>
        <button id="close-btn" style="background: #E53935; color: white; border: none; border-radius: 4px; cursor: pointer; padding: 5px 10px; font-weight: bold;">Dừng Tool</button>
    </div>
    <div style="font-size: 12px; line-height: 1.45; color: #BDBDBD;">
        Kết quả sẽ được chèn ngay dưới từng bài viết sau khi quét xong.
    </div>
`;
document.body.appendChild(displayContainer);

const processedPosts = new WeakSet();
const pendingPosts = new WeakSet();

function createResultBlock() {
    const resultBlock = document.createElement('div');
    resultBlock.dataset.fbToxicResult = 'true';
    Object.assign(resultBlock.style, {
        marginTop: '8px',
        padding: '10px 12px',
        borderRadius: '8px',
        background: 'rgba(255, 255, 255, 0.04)',
        border: '1px solid rgba(255, 255, 255, 0.12)',
        color: '#E0E0E0',
        whiteSpace: 'pre-wrap',
        lineHeight: '1.5'
    });

    return resultBlock;
}

function setTextLine(parent, text, color, fontWeight) {
    const line = document.createElement('div');
    line.textContent = text;
    line.style.color = color;
    if (fontWeight) {
        line.style.fontWeight = fontWeight;
    }
    parent.appendChild(line);
}

function renderResult(post, authorName, contentText, data) {
    let resultBlock = post.querySelector('[data-fb-toxic-result="true"]');

    if (!resultBlock) {
        resultBlock = createResultBlock();
        post.appendChild(resultBlock);
    }

    resultBlock.innerHTML = '';

    const authorLine = document.createElement('div');
    authorLine.textContent = authorName;
    authorLine.style.color = '#64B5F6';
    authorLine.style.fontSize = '14px';
    authorLine.style.fontWeight = '700';
    resultBlock.appendChild(authorLine);

    const contentLine = document.createElement('div');
    contentLine.textContent = contentText;
    contentLine.style.marginTop = '6px';
    contentLine.style.color = '#E0E0E0';
    resultBlock.appendChild(contentLine);

    const verdictColor = data.safe ? '#4CAF50' : '#FF5252';
    setTextLine(resultBlock, `Kết luận: ${data.verdict ?? 'UNKNOWN'}`, verdictColor, '700');
    setTextLine(
        resultBlock,
        `Toxic: ${data.toxic?.label ?? 'N/A'} (${((data.toxic?.confidence ?? 0) * 100).toFixed(2)}%)`,
        '#FFD54F'
    );
    setTextLine(
        resultBlock,
        `Spam: ${data.spam?.label ?? 'N/A'} (${((data.spam?.confidence ?? 0) * 100).toFixed(2)}%)`,
        '#81C784'
    );
}

function renderError(post, authorName, contentText, message) {
    let resultBlock = post.querySelector('[data-fb-toxic-result="true"]');

    if (!resultBlock) {
        resultBlock = createResultBlock();
        post.appendChild(resultBlock);
    }

    resultBlock.innerHTML = '';

    const authorLine = document.createElement('div');
    authorLine.textContent = authorName;
    authorLine.style.color = '#64B5F6';
    authorLine.style.fontSize = '14px';
    authorLine.style.fontWeight = '700';
    resultBlock.appendChild(authorLine);

    const contentLine = document.createElement('div');
    contentLine.textContent = contentText;
    contentLine.style.marginTop = '6px';
    contentLine.style.color = '#E0E0E0';
    resultBlock.appendChild(contentLine);

    setTextLine(resultBlock, `Lỗi gọi API: ${message}`, '#FF8A80', '700');
}

// 2. Hàm quét và bóc tách dữ liệu
function scanFacebookFeed() {
    const posts = document.querySelectorAll('div[aria-posinset]');

    posts.forEach(post => {
        const authorNode = post.querySelector('[data-ad-rendering-role="profile_name"]');
        if (!authorNode) {
            return;
        }

        let authorName = authorNode.innerText.replace(/\n/g, ' ').trim();
        authorName = authorName.split('·')[0].replace('Theo dõi', '').trim();

        const contentNode = post.querySelector('[data-ad-rendering-role="story_message"], [data-ad-comet-preview="message"]');
        let contentText = contentNode ? contentNode.innerText.trim() : '';

        if (contentText === '') {
            contentText = '[Chỉ có hình ảnh/Video hoặc không có nội dung chữ]';
        }

        if (processedPosts.has(post) || pendingPosts.has(post)) {
            return;
        }

        pendingPosts.add(post);
        console.log(`👤: ${authorName}`);
        console.log(`📝: ${contentText.substring(0, 50)}...`);

        const placeholder = createResultBlock();
        placeholder.textContent = 'Đang phân tích nội dung...';
        post.appendChild(placeholder);

        chrome.runtime.sendMessage(
            {
                action: 'analyze',
                text: contentText
            },
            response => {
                pendingPosts.delete(post);

                if (chrome.runtime.lastError) {
                    const errorMessage = chrome.runtime.lastError.message;
                    console.error('API Error:', errorMessage);
                    renderError(post, authorName, contentText, errorMessage);
                    processedPosts.add(post);
                    return;
                }

                if (!response || !response.ok) {
                    const errorMessage = response?.error || 'Không nhận được phản hồi từ API';
                    console.error('API Error:', errorMessage);
                    renderError(post, authorName, contentText, errorMessage);
                    processedPosts.add(post);
                    return;
                }

                renderResult(post, authorName, contentText, response.data);
                displayContainer.scrollTop = displayContainer.scrollHeight;
                processedPosts.add(post);
            }
        );
    });
}

// 3. Khởi chạy quét lặp lại mỗi 1.5 giây
const scannerInterval = setInterval(scanFacebookFeed, 1500);
console.log("👀 Bắt đầu quét... Hãy từ từ cuộn chuột xuống để tool lấy dữ liệu nhé!");

// 4. Xử lý nút Dừng
document.getElementById('close-btn').addEventListener('click', () => {
    clearInterval(scannerInterval);
    displayContainer.remove();
    console.log("🛑 Đã dừng lấy dữ liệu.");
});