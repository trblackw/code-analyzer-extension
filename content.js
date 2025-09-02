// Content script for Code Analyzer extension
// This runs on every page and can be used for more advanced analysis

// Store page analysis data
let pageAnalysis = null;

// Function to detect language from file extension or content
function detectLanguage(url, content) {
  const extension = url.split('.').pop().toLowerCase();
  
  const langMap = {
    'js': 'javascript',
    'jsx': 'javascript',
    'ts': 'typescript', 
    'tsx': 'typescript',
    'css': 'css',
    'scss': 'scss',
    'sass': 'scss',
    'less': 'less',
    'html': 'html',
    'htm': 'html',
    'php': 'php',
    'py': 'python',
    'rb': 'ruby',
    'go': 'go',
    'rs': 'rust',
    'java': 'java',
    'c': 'c',
    'cpp': 'cpp',
    'cs': 'csharp',
    'yml': 'yaml',
    'yaml': 'yaml',
    'json': 'json',
    'xml': 'xml'
  };
  
  return langMap[extension] || 'unknown';
}

// Enhanced analysis that could be called by popup
function performEnhancedAnalysis() {
  const results = {
    languages: {},
    totalLines: 0,
    files: [],
    timestamp: new Date().toISOString()
  };
  
  function countLines(code) {
    if (!code || typeof code !== 'string') return 0;
    // Count non-empty lines
    return code.split('\n').filter(line => line.trim().length > 0).length;
  }
  
  function addToResults(lang, lines, filename = '') {
    if (lines > 0) {
      results.languages[lang] = (results.languages[lang] || 0) + lines;
      results.totalLines += lines;
      
      if (filename) {
        results.files.push({
          name: filename,
          language: lang,
          lines: lines
        });
      }
    }
  }
  
  // Analyze current document
  const htmlContent = document.documentElement.outerHTML;
  addToResults('html', countLines(htmlContent), 'index.html');
  
  // Analyze all style elements
  document.querySelectorAll('style').forEach((style, index) => {
    const lines = countLines(style.textContent);
    addToResults('css', lines, `inline-style-${index + 1}.css`);
  });
  
  // Analyze all script elements
  document.querySelectorAll('script:not([src])').forEach((script, index) => {
    const lines = countLines(script.textContent);
    
    // Try to detect if it's TypeScript-like content
    const content = script.textContent;
    const lang = (content.includes('interface ') || 
                  content.includes(': string') || 
                  content.includes(': number') ||
                  content.includes('as ')) ? 'typescript' : 'javascript';
    
    addToResults(lang, lines, `inline-script-${index + 1}.${lang === 'typescript' ? 'ts' : 'js'}`);
  });
  
  // List external resources (can't fetch due to CORS, but can catalog)
  document.querySelectorAll('script[src], link[rel="stylesheet"]').forEach(element => {
    const src = element.getAttribute('src') || element.getAttribute('href');
    if (src) {
      const lang = detectLanguage(src, '');
      const filename = src.split('/').pop() || src;
      
      // Add placeholder entry
      results.files.push({
        name: filename,
        language: lang,
        lines: 0, // Can't count without fetching
        external: true,
        url: src
      });
    }
  });
  
  return results;
}

// Listen for messages from popup or background script
chrome.runtime.onMessage?.addListener((request, sender, sendResponse) => {
  if (request.action === 'analyzeCode') {
    const analysis = performEnhancedAnalysis();
    sendResponse(analysis);
  }
});

// Store initial analysis
pageAnalysis = performEnhancedAnalysis();

console.log('Code Analyzer: Content script loaded', pageAnalysis);