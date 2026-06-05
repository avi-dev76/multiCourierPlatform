import fs from 'fs';
import path from 'path';

const logDir = path.join(process.cwd(), 'logs');
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}
const errorLogPath = path.join(logDir, 'error.log');

function writeToLog(level: string, logObject: string | object) {
  const timestamp = new Date().toISOString();
  let logData: any;
  if (typeof logObject === 'string') {
    logData = { timestamp, level, message: logObject };
  } else {
    logData = { timestamp, level, ...logObject };
  }
  
  const logString = JSON.stringify(logData);
  
  if (level === 'INFO') {
    console.log(logString);
  } else if (level === 'WARN') {
    console.warn(logString);
    fs.appendFileSync(errorLogPath, logString + '\n');
  } else if (level === 'ERROR') {
    console.error(logString);
    fs.appendFileSync(errorLogPath, logString + '\n');
  }
}

export const logger = {
  info: (logObject: string | object) => writeToLog('INFO', logObject),
  warn: (logObject: string | object) => writeToLog('WARN', logObject),
  error: (logObject: string | object) => writeToLog('ERROR', logObject)
};
