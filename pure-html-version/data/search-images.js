const fs = require('fs');
const https = require('https');

// КОНФИГУРАЦИЯ
const SERPER_API_KEY = 'c15fdf5a8b4cc7632d8aab72c51aafa77b629145'; // Ваш ключ Serper.dev
const FORCE_UPDATE = false; // true = обновить ВСЕ изображения, даже хорошие

// Список плохих/заглушечных URL
const BAD_PATTERNS = [
  'placeholder',
  'adebiportal.kz/images',
  'img.youtube.com/vi/a1b2c3d4e5',
  'img.youtube.com/vi/b2c3d4e5f6',
  'img.youtube.com/vi/qwe123rty',
  'img.youtube.com/vi/q1eW0w621w8',
  'img.youtube.com/vi/a1b2c3',
  'basket-29.wbbasket.ru', // wildberries заглушки
  'avatars.mds.yandex.net', // яндекс заглушки
  'sun9-', // vk заглушки с ограниченным доступом
  'vki7.okcdn.ru', // ок заглушки
  'maxresdefault.jpg', // youtube шаблон
  '// Заглушка',
  'undefined',
  'null',
  ''
];

// Читаем movies.js
const moviesContent = fs.readFileSync('movies.js', 'utf8');
const moviesMatch = moviesContent.match(/const movies =\s*(\[[\s\S]*?\]);/);
if (!moviesMatch) {
  console.error('Не удалось найти данные в movies.js');
  console.log('Начало файла:', moviesContent.substring(0, 200));
  process.exit(1);
}

let items;
try {
  items = eval(moviesMatch[1]);
} catch (e) {
  console.error('Ошибка парсинга данных:', e);
  process.exit(1);
}

console.log(`Найдено ${items.length} карточек`);
console.log(`Режим FORCE_UPDATE: ${FORCE_UPDATE}`);

// Функция проверки - плохой ли URL
function isBadUrl(url) {
  if (!url || url === '' || url === 'undefined' || url === 'null') return true;
  return BAD_PATTERNS.some(pattern => url.toLowerCase().includes(pattern.toLowerCase()));
}

// Функция поиска через Serper.dev (Google Images)
async function searchSerper(query) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({ q: query, num: 1 });
    
    const options = {
      hostname: 'google.serper.dev',
      path: '/images',
      method: 'POST',
      headers: {
        'X-API-KEY': SERPER_API_KEY,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      },
      timeout: 15000
    };
    
    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const result = JSON.parse(data);
          if (result.images && result.images.length > 0) {
            resolve({ url: result.images[0].imageUrl, title: result.images[0].title });
          } else {
            resolve(null);
          }
        } catch (e) {
          console.log('  Ошибка парсинга:', e.message);
          resolve(null);
        }
      });
    });
    
    req.on('error', (e) => {
      console.log('  Ошибка запроса:', e.message);
      resolve(null);
    });
    
    req.on('timeout', () => {
      console.log('  Таймаут запроса');
      req.destroy();
      resolve(null);
    });
    
    req.write(postData);
    req.end();
  });
}

// Основная функция
async function processItems() {
  let updatedCount = 0;
  let failedCount = 0;
  let skippedCount = 0;
  let badUrlsFound = 0;
  
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const currentUrl = item.poster || null;
    
    const needsUpdate = FORCE_UPDATE || !currentUrl || isBadUrl(currentUrl);
    
    if (!needsUpdate) {
      console.log(`[${i + 1}/${items.length}] ${item.title} - OK, пропускаем`);
      skippedCount++;
      continue;
    }
    
    if (currentUrl && isBadUrl(currentUrl)) {
      console.log(`[${i + 1}/${items.length}] ${item.title} - ПЛОХОЙ URL: ${currentUrl.substring(0, 50)}...`);
      badUrlsFound++;
    } else {
      console.log(`[${i + 1}/${items.length}] ${item.title} - ищем изображение...`);
    }
    
    const searchQuery = `${item.title} ${item.titleRu} movie poster`;
    
    let result = null;
    // Используем Serper.dev для поиска изображений
    result = await searchSerper(searchQuery);
    if (!result) result = await searchSerper(`${item.title} movie poster`);
    if (!result) result = await searchSerper(`${item.titleRu} постер фильма`);
    if (!result) result = await searchSerper(item.title);
    
    if (result) {
      item.poster = result.url;
      updatedCount++;
      console.log(`  ✓ Обновлено: ${result.url.substring(0, 60)}...`);
    } else {
      if (isBadUrl(currentUrl)) {
        item.poster = '';
      }
      failedCount++;
      console.log(`  ✗ Не найдено`);
    }
    
    await new Promise(r => setTimeout(r, 300));
  }
  
  const newDataContent = `const movies = ${JSON.stringify(items, null, 2)};`;
  fs.writeFileSync('movies.js', newDataContent);
  
  console.log(`\n=== ГОТОВО ===`);
  console.log(`Найдено плохих URL: ${badUrlsFound}`);
  console.log(`Обновлено: ${updatedCount}`);
  console.log(`Не найдено: ${failedCount}`);
  console.log(`Пропущено (хорошие): ${skippedCount}`);
}

processItems().catch(console.error);
