// Thêm CSS dùng chung để ẩn bình luận an toàn
const customStyle = document.createElement('style');
customStyle.innerHTML = `
    div[data-hide-comments="true"] div[role="article"]:not([aria-posinset]) {
        display: none !important;
    }
    div[data-hide-comments="true"] ul {
        display: none !important;}`;
document.head.appendChild(customStyle);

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
        <h3 style="margin: 0; font-size: 15px; color: #4CAF50;">\u{2705} Data Bảng Tin & Cmt</h3>
        <button id="close-btn" style="background: #E53935; color: white; border: none; border-radius: 4px; cursor: pointer; padding: 5px 10px; font-weight: bold;">Dừng Tool</button>
    </div>`;
document.body.appendChild(displayContainer);

const processedPosts = new WeakSet();
const pendingPosts = new WeakSet();
const processedPostsForToggle = new WeakSet(); // Track các post đã gắn nút ẩn cmt

// Hàm chèn chữ
function renderInlineResult(targetNode, data, isComment = false) {
    // console.log('ok',data)
    if (!targetNode) return;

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
        resultSpan.textContent = ` Không sạch (${data.verdict || 'Không xác định'})`;
        resultSpan.style.color = '#FF5252';
    }

    targetNode.insertAdjacentElement('afterend', resultSpan);
}

// Xử lý chung gọi API
function processItem(element, type, authorName, contentText, targetNode) {
    if (!authorName || !contentText) return;

    pendingPosts.add(element);
    console.log(`\n${type === 'BÀI VIẾT' ? '\u{1F50D}' : '\u{1F4AC}'} [PHÁT HIỆN ${type} MỚI]`);
    console.log(`\u{1F464} Tác giả: ${authorName}`);
    console.log(`\u{1F4DD} Nội dung: ${contentText.substring(0, 100)}${contentText.length > 100 ? '...' : ''}`);

    chrome.runtime.sendMessage(
        { action: 'analyze', text: contentText },
        response => {
            pendingPosts.delete(element);

            if (chrome.runtime.lastError || !response || !response.data) {
                processedPosts.add(element);
                return;
            }

            const apiData = response.data;
            const isSafe = (apiData && (apiData.safe === true || apiData.verdict === "SAFE"));
            const verdictText = isSafe ? "\u{2705} SẠCH" : `\u{26A0}\u{FE0F} KHÔNG SẠCH (${(apiData && apiData.verdict) || 'Không xác định'})`;

            console.log(`\u{1F4CA} Đánh giá: ${verdictText}`);
            console.log(`-------------------------------------------------`);

            renderInlineResult(targetNode, apiData, type === 'BÌNH LUẬN');

            // Nếu không sạch, thêm nút ẩn chỉ cho bài viết/bình luận này
            if (!isSafe && !processedPostsForToggle.has(element)) {
                processedPostsForToggle.add(element);

                const hideBtn = document.createElement('div');

                if (type === 'BÀI VIẾT') {
                    hideBtn.innerHTML = 'Ẩn bình luận';
                    Object.assign(hideBtn.style, {
                        backgroundColor: '#E53935',
                        color: '#ffffff',
                        padding: '8px 12px',
                        margin: '10px 16px 16px 16px',
                        borderRadius: '6px',
                        fontWeight: '600',
                        cursor: 'pointer',
                        textAlign: 'center',
                        fontSize: '14px',
                        userSelect: 'none',
                        boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)'
                    });

                    hideBtn.onmouseover = () => { if(element.getAttribute('data-hide-comments') !== 'true') hideBtn.style.opacity = '0.9'; };
                    hideBtn.onmouseout = () => { if(element.getAttribute('data-hide-comments') !== 'true') hideBtn.style.opacity = '1'; };

                    hideBtn.onclick = (e) => {
                        e.stopPropagation();
                        const isHidden = element.getAttribute('data-hide-comments') === 'true';
                        if (isHidden) {
                            element.setAttribute('data-hide-comments', 'false');
                            hideBtn.innerHTML = 'Ẩn bình luận';
                            hideBtn.style.backgroundColor = '#E53935';
                        } else {
                            element.setAttribute('data-hide-comments', 'true');
                            hideBtn.innerHTML = 'Hiện bình luận';
                            hideBtn.style.backgroundColor = '#65676B';
                        }
                    };

                    element.appendChild(hideBtn);
                } else {
                    // For comments: add a small toggle that hides the single comment element
                    hideBtn.innerHTML = 'Ẩn bình luận này';
                    Object.assign(hideBtn.style, {
                        backgroundColor: '#E53935',
                        color: '#fff',
                        padding: '4px 8px',
                        margin: '6px 0 0 0',
                        borderRadius: '4px',
                        fontSize: '12px',
                        cursor: 'pointer',
                        display: 'inline-block'
                    });

                    hideBtn.onclick = (e) => {
                        e.stopPropagation();
                        const isHidden = element.getAttribute('data-hidden') === 'true';
                        if (isHidden) {
                            element.setAttribute('data-hidden', 'false');
                            element.style.display = '';
                            hideBtn.innerHTML = 'Ẩn bình luận này';
                        } else {
                            element.setAttribute('data-hidden', 'true');
                            element.style.display = 'none';
                            hideBtn.innerHTML = 'Hiện bình luận này';
                        }
                    };

                    element.appendChild(hideBtn);
                }
            }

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

        const authorNodes = comment.querySelectorAll('span[dir="auto"], a[role="link"]');
        let authorName = '';
        let targetNodeForName = null;

        for (let node of authorNodes) {
            let text = node.innerText.trim();
            if (text && text.length > 1 && !['Thích', 'Phản hồi', 'Chia sẻ'].includes(text)) {
                if (node.children.length === 0 || (node.children.length === 1 && node.children[0].tagName === 'SPAN')) {
                    authorName = text;
                    targetNodeForName = node; 
                    break;
                }
            }
        }

        if (!authorName) return;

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

const closeBtn = document.getElementById('close-btn');
if (closeBtn) {
    closeBtn.addEventListener('click', () => {
        clearInterval(scannerInterval);
        if (displayContainer && typeof displayContainer.remove === 'function') {
            displayContainer.remove();
        }
    });
}
