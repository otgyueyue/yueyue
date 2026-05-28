const express = require('express');
const app = express();

app.use(express.json());

app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.header('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

const DOUBAO_API = 'https://www.doubao.com/creativity/share/get_video_share_info';

app.get('/', (req, res) => {
  res.json({
    success: true,
    message: '豆包去水印API服务运行中',
    usage: 'GET /video?share_id=xxx&video_id=xxx',
    version: '3.0.0 (Vercel)',
    time: new Date().toISOString()
  });
});

app.get('/video', async (req, res) => {
  const { share_id, video_id } = req.query;
  
  if (!share_id || !video_id) {
    return res.status(400).json({
      success: false,
      error: '缺少参数：需要 share_id 和 video_id'
    });
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    
    const response = await fetch(DOUBAO_API, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json',
        'Referer': 'https://www.doubao.com/',
        'Origin': 'https://www.doubao.com'
      },
      body: JSON.stringify({
        share_id: share_id,
        video_id: video_id
      }),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      return res.status(502).json({
        success: false,
        error: `豆包API返回错误: ${response.status}`
      });
    }

    const data = await response.json();

    if (data.code === 0 && data.data) {
      const videoData = data.data;
      let videoUrl = '';
      let coverUrl = '';
      let title = videoData.title || '';
      let promptText = videoData.prompt_text || '';

      if (Array.isArray(videoData.video_list) && videoData.video_list.length > 0) {
        const video = videoData.video_list[0];
        videoUrl = video.url || video.play_addr?.url_list?.[0] || '';
        
        if (videoUrl && videoUrl.includes('watermark')) {
          videoUrl = videoUrl.replace(/watermark[^&]*/g, 'no_watermark');
        }
        
        coverUrl = video.cover?.url_list?.[0] || 
                   video.dynamic_cover?.url_list?.[0] || 
                   video.cover || '';
      } else if (videoData.video_url) {
        videoUrl = videoData.video_url;
        coverUrl = videoData.cover_url || '';
      }

      if (!title && !promptText) {
        title = '豆包AI无水印视频';
      }

      return res.json({
        success: true,
        video: {
          url: videoUrl,
          poster: coverUrl,
          cover: coverUrl,
          title: title,
          prompt: promptText || title,
          duration: videoData.duration || '',
          quality: '高清原画'
        }
      });
    } else {
      const errorMsg = data.message || data.tip || '解析失败';
      return res.status(400).json({
        success: false,
        error: errorMsg,
        message: '请检查分享链接是否正确或已过期'
      });
    }
  } catch (error) {
    console.error('API Error:', error.message);
    
    let errorMessage = '服务器内部错误';
    if (error.name === 'AbortError') {
      errorMessage = '请求超时，请稍后重试';
    }
    
    return res.status(500).json({
      success: false,
      error: errorMessage
    });
  }
});

app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: '接口不存在'
  });
});

module.exports = app;