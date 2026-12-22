import {fold, withoutLinks} from './career-text.js';

// id, label, group, pattern on accent-free lowercase text, import names, config files.
// Import names and config files are what the repository scan accepts as usage.
const rows = [
  ['python','Python','lang','python\\d*(?:\\.\\d+)?',[],[]],
  ['javascript','JavaScript','lang','javascript|es6|js',[],[]],
  ['typescript','TypeScript','lang','typescript',[],[/(^|\/)tsconfig[^/]*\.json$/]],
  ['java','Java','lang','java',[],[]],
  ['csharp','C#','lang','c#|c sharp',[],[]],
  ['dotnet','.NET','web','(?:asp)?\\.net(?: core)?|dotnet',[],[/\.csproj$/]],
  ['cpp','C/C++','lang','c\\+\\+|c/c\\+\\+',[],[]],
  ['go','Go','lang','golang|go(?= (?:lang|developer|engineer|backend))',[],[/(^|\/)go\.mod$/]],
  ['rust','Rust','lang','rust',[],[/(^|\/)cargo\.toml$/]],
  ['php','PHP','lang','php|laravel',[],[]],
  ['kotlin','Kotlin','lang','kotlin',[],[]],
  ['swift','Swift','lang','swift(?:ui)?',[],[]],
  ['sql','SQL','data','(?:t-?|pl/)?sql',['sqlite3','sqlalchemy','psycopg2','pyodbc','mysql','pg'],[/\.sql$/]],
  ['ml','Machine Learning','ai','machine learning|hoc may|ml(?= (?:model|engineer|pipeline|algorithm|system))|ai/ml',['sklearn','xgboost','lightgbm','catboost'],[]],
  ['dl','Deep Learning','ai','deep learning|hoc sau|neural networks?',['torch','tensorflow','keras'],[]],
  ['pytorch','PyTorch','ai','pytorch',['torch','torchvision'],[]],
  ['tensorflow','TensorFlow / Keras','ai','tensorflow|keras',['tensorflow','keras'],[]],
  ['sklearn','Scikit-learn','ai','scikit-?learn|sklearn',['sklearn'],[]],
  ['cv','Computer Vision','ai','computer vision|thi giac may tinh|image processing|xu ly anh|object detection|yolo\\w*',['cv2','mediapipe','ultralytics','torchvision'],[]],
  ['opencv','OpenCV','ai','opencv',['cv2'],[]],
  ['mediapipe','MediaPipe','ai','mediapipe',['mediapipe'],[]],
  ['nlp','NLP','ai','nlp|natural language processing|xu ly ngon ngu tu nhien',['nltk','spacy','underthesea','transformers'],[]],
  ['llm','LLM / Generative AI','ai','llms?|large language models?|generative ai|gen ?ai|gpt(?:-?\\d\\w*)?|chatgpt|openai|gemini|claude|mo hinh ngon ngu lon',['openai','anthropic','google.generativeai','google.genai','@google/genai','@google/generative-ai','@anthropic-ai/sdk','langchain','ollama','groq'],[]],
  ['rag','RAG','ai','rag|retrieval.augmented(?: generation)?',['llama_index'],[]],
  ['agents','AI Agent','ai','ai agents?|agentic|multi-?agents?|llm agents?|agents?(?= (?:framework|workflow|orchestration|system))',['langgraph','crewai','autogen','google.adk'],[]],
  ['langchain','LangChain / LangGraph','ai','langchain|langgraph|llama-?index',['langchain','langgraph','llama_index','langchain_core','langchain_openai','langchain_community'],[]],
  ['mcp','Model Context Protocol','ai','mcp(?: servers?)?|model context protocol',['mcp','@modelcontextprotocol/sdk','fastmcp'],[]],
  ['prompt','Prompt engineering','ai','prompt(?:ing| engineering| design)',[],[]],
  ['finetune','Fine-tuning','ai','fine-?tun(?:e|ing)|lora|qlora|peft',['peft','trl'],[]],
  ['huggingface','Hugging Face','ai','hugging ?face|transformers',['transformers','datasets','diffusers'],[]],
  ['vectordb','Vector database','ai','vector (?:db|database|store|search)s?|faiss|pinecone|qdrant|milvus|chroma(?:db)?|weaviate|pgvector',['faiss','pinecone','qdrant_client','pymilvus','chromadb','weaviate'],[]],
  ['onnx','ONNX','ai','onnx(?: ?runtime)?',['onnx','onnxruntime'],[]],
  ['edge','Edge AI / IoT','ai','edge (?:ai|computing|device)s?|raspberry pi|jetson|iot',['RPi.GPIO','gpiozero','picamera2','picamera'],[]],
  ['embedded','Embedded / Firmware','lang','embedded|firmware|autosar|rtos|microcontrollers?',[],[/\.ino$/,/(^|\/)platformio\.ini$/]],
  ['mlops','MLOps','ai','mlops|mlflow|kubeflow|model (?:deployment|serving|monitoring)|sagemaker|vertex ai',['mlflow','wandb'],[]],
  ['speech','Speech / Audio AI','ai','speech|asr|tts|whisper',['whisper','librosa','speech_recognition'],[]],
  ['automation','Workflow automation','ai','n8n|zapier|make\\.com|workflow automation|power automate|rpa|uipath|ai automation|tu dong hoa quy trinh',[],[]],
  ['appsscript','Google Apps Script','ai','apps script',[],[/\.gs$/,/(^|\/)appsscript\.json$/]],
  ['scraping','Web scraping','data','(?:web )?(?:scraping|crawling|crawler)|scrapy|beautifulsoup',['bs4','scrapy'],[]],
  ['pandas','Pandas / NumPy','data','pandas|numpy',['pandas','numpy'],[]],
  ['dataviz','Data visualization','data','data visuali[sz]ation|power ?bi|tableau|looker|matplotlib|truc quan hoa du lieu',['matplotlib','seaborn','plotly'],[]],
  ['etl','ETL / Data pipeline','data','etl|elt|data pipelines?|airflow|dbt|data warehouse',['airflow','dbt'],[]],
  ['spark','Apache Spark','data','(?:apache |py)?spark|databricks|hadoop',['pyspark'],[]],
  ['kafka','Kafka / Message queue','data','kafka|rabbitmq|message (?:queue|broker)s?|pub/?sub',['kafka','pika','kafkajs','amqplib'],[]],
  ['statistics','Statistics','data','statistics|statistical|thong ke',['scipy','statsmodels'],[]],
  ['excel','Excel / Google Sheets','data','excel|google sheets?|spreadsheets?',['openpyxl'],[]],
  ['postgres','PostgreSQL','data','postgres(?:ql)?',['psycopg2','psycopg','asyncpg','pg'],[]],
  ['mysql','MySQL','data','mysql|mariadb',['mysql','pymysql','mysql2'],[]],
  ['sqlserver','SQL Server','data','(?:ms ?)?sql server|mssql|t-sql',['pyodbc','mssql'],[]],
  ['mongodb','MongoDB / NoSQL','data','mongo(?:db)?|nosql|dynamodb|firestore',['pymongo','mongoose','mongodb'],[]],
  ['redis','Redis','data','redis',['redis','ioredis'],[]],
  ['fastapi','FastAPI','web','fast ?api',['fastapi'],[]],
  ['django','Django','web','django',['django','rest_framework'],[]],
  ['flask','Flask','web','flask',['flask'],[]],
  ['nodejs','Node.js','web','node(?:\\.?js)?(?! ?red)',['express','fastify','node:http','node:fs'],[]],
  ['express','Express','web','express\\.?js',['express'],[]],
  ['nestjs','NestJS','web','nest\\.?js',['@nestjs/core','@nestjs/common'],[]],
  ['spring','Spring Boot','web','spring(?: ?boot| framework| mvc| cloud)?',[],[]],
  ['react','React','web','react(?:\\.?js)?(?! (?:to|quickly|native))',['react','react-dom'],[]],
  ['reactnative','React Native / Flutter','web','react native|flutter',['react-native'],[/(^|\/)pubspec\.yaml$/]],
  ['nextjs','Next.js','web','next\\.?js',['next','next/link','next/server','next/navigation'],[/(^|\/)next\.config\.\w+$/]],
  ['vue','Vue','web','vue(?:\\.?js)?|nuxt',['vue','nuxt'],[]],
  ['angular','Angular','web','angular(?:\\.?js)?',['@angular/core'],[/(^|\/)angular\.json$/]],
  ['htmlcss','HTML/CSS','web','html5?|css3?|tailwind(?: ?css)?|bootstrap|sass',[],[/\.css$/]],
  ['streamlit','Streamlit / Gradio','web','streamlit|gradio',['streamlit','gradio'],[]],
  ['rest','REST API','web','rest(?:ful)?(?: apis?)|restful|apis?(?= (?:design|development|integration))|api integration|tich hop api',['fastapi','flask','express','rest_framework'],[]],
  ['graphql','GraphQL','web','graphql',['graphql','@apollo/client','@apollo/server'],[]],
  ['websocket','WebSocket / Realtime','web','web ?sockets?|socket\\.io|webrtc',['websockets','socket.io','ws','peerjs'],[]],
  ['microservices','Microservices','web','micro-?services?',[],[]],
  ['docker','Docker','infra','docker(?: ?compose)?|containeri[sz]ation|containers',[],[/(^|\/)dockerfile[^/]*$/,/(^|\/)(?:docker-)?compose[^/]*\.ya?ml$/]],
  ['kubernetes','Kubernetes','infra','kubernetes|k8s|helm',[],[/(^|\/)(?:k8s|helm|charts)\//]],
  ['cicd','CI/CD','infra','ci ?/ ?cd|continuous (?:integration|delivery|deployment)|github actions|gitlab ci|jenkins',[],[/^\.github\/workflows\/[^/]+\.ya?ml$/,/(^|\/)\.gitlab-ci\.yml$/,/(^|\/)jenkinsfile$/]],
  ['aws','AWS','infra','aws|amazon web services|ec2',['boto3','aws-sdk','@aws-sdk/client-s3'],[]],
  ['gcp','Google Cloud','infra','gcp|google cloud(?: platform)?|bigquery',['google.cloud'],[]],
  ['azure','Azure','infra','azure',['azure','@azure/openai'],[]],
  ['vercel','Vercel / Cloudflare','infra','vercel|cloudflare(?: workers?)?|netlify',[],[/(^|\/)vercel\.(?:json|ts)$/,/(^|\/)wrangler\.(?:toml|jsonc?)$/]],
  ['terraform','Terraform','infra','terraform|infrastructure as code',[],[/\.tf$/]],
  ['linux','Linux / Shell','infra','linux|unix|bash|shell script(?:ing)?|ubuntu',[],[/\.sh$/]],
  ['git','Git','practice','git(?:hub|lab)?(?! ?(?:actions|ci\\b))|version control',[],[]],
  ['testing','Automated testing','test','(?:unit|integration|automated|automation|regression|e2e|end-to-end) test(?:ing|s)?|test automation|kiem thu(?: tu dong)?|pytest|jest|junit',['pytest','unittest','node:test','vitest','@jest/globals'],[]],
  ['playwright','Playwright / Cypress','test','playwright|cypress',['@playwright/test','playwright','cypress'],[/(^|\/)(?:playwright|cypress)\.config\.\w+$/]],
  ['seleniumqa','Selenium / Appium','test','selenium|appium|webdriver',['selenium','appium'],[]],
  ['apitest','API testing','test','api test(?:ing)?|postman|jmeter|rest ?assured',[],[/postman_collection\.json$/]],
  ['manualtest','Test case / QA process','test','test (?:cases?|plans?|scenarios?)|manual test(?:ing|er)?|istqb|bug report(?:ing)?|jira',[],[]],
  ['oop','OOP / Design patterns','practice','oop|object.oriented|design patterns?|huong doi tuong',[],[]],
  ['dsa','Data structures & algorithms','practice','data structures?|algorithms?|cau truc du lieu|giai thuat|thuat toan',[],[]],
  ['agile','Agile / Scrum','practice','agile|scrum|kanban',[],[]],
  ['security','Application security','practice','(?:application|web|cyber) ?security|owasp|oauth2?|jwt',['jsonwebtoken','jose'],[]],
];

export const skills = rows.map(([id,label,group,pattern,imports,files])=>({id:String(id),label:String(label),group:String(group),
  imports:/** @type {string[]} */(imports),files:/** @type {RegExp[]} */(files),
  // A dot blocks a match only when it glues two words together ("node.js" is not "js").
  regex:new RegExp('(?<![a-z0-9+#_])(?<![a-z0-9]\\.)(?:'+pattern+')(?![a-z0-9+#_])','g')}));
const byId = new Map(skills.map(skill=>[skill.id,skill]));
export const skillGroups = {lang:'Ngôn ngữ', ai:'AI / ML', data:'Dữ liệu', web:'Backend & Web', infra:'Hạ tầng', test:'Kiểm thử', practice:'Nền tảng'};
export const skillLabel = id => byId.get(id)?.label || String(id);
export const skillById = id => byId.get(id);

/** @returns {Map<string,number>} skill id to number of mentions */
export function detectSkills(value) {
  const text = fold(withoutLinks(value)), found = new Map();
  for (const skill of skills) {
    const count = text.match(skill.regex)?.length || 0;
    if (count) found.set(skill.id,count);
  }
  return found;
}

/** Matches a name typed by the user ("nodejs", "Machine Learning") to a known skill id. */
export function skillIdFor(name) {
  const text = fold(name).trim();
  if (!text) return '';
  const exact = skills.find(skill=>fold(skill.label)===text || skill.id===text);
  return exact?.id || skills.find(skill=>text.match(skill.regex)?.[0]===text)?.id || '';
}

const languageFiles = [['python',/\.py$/],['javascript',/\.[cm]?jsx?$/],['typescript',/\.tsx?$/],['java',/\.java$/],['csharp',/\.cs$/],
  ['cpp',/\.(?:cpp|cc|cxx|hpp|ino)$/],['go',/\.go$/],['rust',/\.rs$/],['php',/\.php$/],['kotlin',/\.kt$/],['swift',/\.swift$/]];
export const vendored = path => /(^|\/)(?:node_modules|vendor|dist|build|\.venv|venv|env|site-packages|__pycache__|bin|obj|\.next|third_party|packages)\//i.test(path) || /\.min\.(?:js|css)$/i.test(path);
export const languageOf = path => String(languageFiles.find(([,pattern])=>/** @type {RegExp} */(pattern).test(path.toLowerCase()))?.[0] || '');
