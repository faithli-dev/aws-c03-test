import { writeFile } from "node:fs/promises";
import { QUESTION_BANK } from "../src/data/questions.js";
import { EXAM_DOMAINS } from "../src/data/domains.js";

const outputPath = new URL("../src/data/questions.js", import.meta.url);
const shouldWrite = process.argv.includes("--write");

const rules = {
  1: [
    [/\b(iam|iam identity center|identity center|sts|mfa|root user|least privilege|access key|credential|authentication|authorization)\b/gi, 7],
    [/\b(kms|customer managed key|encryption|encrypt|decrypt|secret|secrets manager|parameter store|certificate manager|acm|tls|ssl)\b/gi, 6],
    [/\b(scp|service control polic|organizations|principalorgid|principalorgpaths|resource polic|bucket polic|key polic)\b/gi, 7],
    [/\b(waf|shield|guardduty|macie|inspector|security hub|cloudtrail|ddos|sql injection|threat|vulnerability|firewall)\b/gi, 7],
    [/\b(rekognition|content moderation|inappropriate content|sensitive content|personally identifiable|pii)\b/gi, 5],
    [/\b(security group|network acl|nacl|private subnet|public subnet|vpc endpoint|interface endpoint|gateway endpoint|privatelink)\b/gi, 5],
    [/\b(data at rest|data in transit|data access|data protection|compliance|audit|secure access)\b/gi, 5],
  ],
  2: [
    [/\b(high availability|highly available|fault[- ]toleran|resilien|disaster recovery|recovery point|rpo|recovery time|rto|failover|standby|active-active|single point of failure)\b/gi, 8],
    [/\b(multi[- ]az|availability zone|cross[- ]region|replication|replicate|backup|restore|durability|persistent|route 53|health check)\b/gi, 5],
    [/\b(sqs|sns|queue|message|publish\/subscribe|decouple|loosely coupled|stateless|event[- ]driven|step functions)\b/gi, 5],
    [/\b(load balancer|application load balancer|network load balancer|auto scaling|autoscaling|scaling out|scale out|scale in)\b/gi, 4],
    [/\b(outage|downtime|availability|continuity|recovery|replace failed|redundancy)\b/gi, 3],
  ],
  3: [
    [/\b(high performance|performance requirement|low latency|latency|throughput|iops|provisioned iops|bandwidth|millisecond|microsecond)\b/gi, 8],
    [/\b(cache|caching|elasticache|read replica|database performance|query performance|memory optimized|compute optimized|gpu|enhanced networking)\b/gi, 6],
    [/\b(kinesis|athena|redshift|emr|glue|data ingestion|data lake|data transfer|transfer acceleration|snowball|datasync|storage gateway)\b/gi, 5],
    [/\b(transcribe|translate|comprehend|polly|lex|sentiment analysis|speech[- ]to[- ]text|text[- ]to[- ]speech)\b/gi, 4],
    [/\b(efs|fsx|ebs|s3|storage class|object storage|file storage|block storage|streaming|batch processing)\b/gi, 3],
    [/\b(vpc peering|cidr block|network topology|subnet|ip address|route table|routing)\b/gi, 3],
    [/\b(scale|scalable|scalability|concurrency|capacity|requests per second|processing speed)\b/gi, 2],
  ],
  4: [
    [/\b(cost[- ]effective|cost[- ]efficient|cost optimization|optimize cost|lowest cost|least expensive|least possible cost|cheapest|reduce cost|minimize cost)\b/gi, 12],
    [/\b(cost|pricing|price|savings plan|reserved instance|reserved instances|spot instance|spot instances|on-demand|cost explorer|aws budgets|cost and usage report)\b/gi, 7],
    [/\b(lifecycle|intelligent[- ]tiering|glacier|archive|infrequent access|rightsiz|idle|shut down|purchase option|pay per request|hdd|gp3)\b/gi, 5],
    [/\b(data transfer cost|nat gateway cost|operational overhead|monthly|per hour|per request|storage tier)\b/gi, 3],
  ],
};

function searchableText(question) {
  return [question.stem, Object.values(question.options), question.explanation]
    .flat()
    .join(" ")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function scoreQuestion(question) {
  const text = searchableText(question);
  return Object.fromEntries(EXAM_DOMAINS.map((domain) => [
    domain.id,
    rules[domain.id].reduce((score, [pattern, weight]) => score + Math.min((text.match(pattern) ?? []).length, 3) * weight, 0),
  ]));
}

function classifyQuestion(question) {
  const scores = scoreQuestion(question);
  const ranked = EXAM_DOMAINS
    .map((domain) => ({ id: domain.id, score: scores[domain.id] }))
    .sort((left, right) => right.score - left.score || left.id - right.id);
  const best = ranked[0];
  if (!best || best.score === 0) {
    throw new Error(`Unable to classify question ${question.id}`);
  }
  return { domain: best.id, scores };
}

const classified = QUESTION_BANK.map((question) => ({
  ...question,
  domain: classifyQuestion(question).domain,
}));

const counts = Object.fromEntries(EXAM_DOMAINS.map((domain) => [domain.id, 0]));
for (const question of classified) counts[question.domain] += 1;

console.log(JSON.stringify({
  total: classified.length,
  counts,
  percentages: Object.fromEntries(EXAM_DOMAINS.map((domain) => [domain.id, Number((counts[domain.id] / classified.length * 100).toFixed(1))])),
  written: shouldWrite,
}, null, 2));

if (shouldWrite) {
  await writeFile(outputPath, `export const QUESTION_BANK = ${JSON.stringify(classified, null, 2)};\n`);
  console.log(`Wrote domain tags to ${outputPath.pathname}`);
}
