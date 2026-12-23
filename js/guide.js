// 美食地圖：一間店有兩張照片時可以切換
// 有兩張照片的店鋪：加上小圓點，點一下切換照片
document.querySelectorAll('.food-card .card-img-wrapper').forEach(wrap => {
    const imgs = wrap.querySelectorAll('.card-img');
    if (imgs.length < 2) return;
    const dots = document.createElement('div');
    dots.className = 'food-dots';
    imgs.forEach((img, i) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.setAttribute('aria-label', `第 ${i + 1} 張照片`);
        if (i === 0) dot.classList.add('is-active');
        dot.addEventListener('click', () => {
            imgs.forEach(x => x.classList.remove('is-active'));
            dots.querySelectorAll('button').forEach(x => x.classList.remove('is-active'));
            img.classList.add('is-active');
            dot.classList.add('is-active');
        });
        dots.appendChild(dot);
    });
    wrap.appendChild(dots);
});
