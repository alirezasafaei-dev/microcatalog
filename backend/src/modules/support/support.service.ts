import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { isUUID } from 'class-validator';
import { createHash } from 'node:crypto';
import { and, asc, eq, isNull, lt, gt, sql } from 'drizzle-orm';
import { DatabaseService } from '../../shared/database/database.service';
import { supportMessages as messages } from '../../shared/database/schema';
import { WriteSupportDto } from './support.dto';

const receiptHash = (value: string) => createHash('sha256').update(value).digest('hex');
const cutoff = sql`now() - interval '30 days'`;

@Injectable()
export class SupportService {
  constructor(
    private readonly database: DatabaseService,
    private readonly config: ConfigService,
  ) {}

  private operator() {
    const id = this.config.get<string>('SUPPORT_OPERATOR_USER_ID');
    return id && isUUID(id) ? id : undefined;
  }

  canAnswer(userId: string, role: string) {
    return role === 'owner' && !!userId && userId === this.operator();
  }

  async send(body: WriteSupportDto) {
    if (!this.operator()) throw new ServiceUnavailableException();
    const db = this.database.getDb();
    const receiptDigest = receiptHash(body.receipt);
    await db.delete(messages).where(lt(messages.createdAt, cutoff));
    const [saved] = await db
      .insert(messages)
      .values({ receiptDigest, topic: body.topic, question: body.question })
      .onConflictDoNothing({ target: messages.receiptDigest })
      .returning({ id: messages.id });
    if (!saved) {
      // A retry after a broken connection can use the same receipt for the same text only.
      const [same] = await db
        .select({ id: messages.id })
        .from(messages)
        .where(
          and(
            eq(messages.receiptDigest, receiptDigest),
            eq(messages.topic, body.topic),
            eq(messages.question, body.question),
          ),
        );
      if (!same) throw new ConflictException();
    }
    return { accepted: true };
  }

  async track(code: string) {
    const [row] = await this.database
      .getDb()
      .select({ reply: messages.reply, answeredAt: messages.answeredAt })
      .from(messages)
      .where(and(eq(messages.receiptDigest, receiptHash(code)), gt(messages.createdAt, cutoff)));
    if (!row) throw new NotFoundException();
    return row;
  }

  async inbox(userId: string, role: string) {
    if (!this.canAnswer(userId, role)) throw new ForbiddenException();
    const items = await this.database
      .getDb()
      .select({
        id: messages.id,
        topic: messages.topic,
        question: messages.question,
        createdAt: messages.createdAt,
      })
      .from(messages)
      .where(and(isNull(messages.answeredAt), gt(messages.createdAt, cutoff)))
      .orderBy(asc(messages.createdAt), asc(messages.id))
      .limit(40);
    return { items };
  }

  async answer(userId: string, role: string, id: string, reply: string) {
    if (!this.canAnswer(userId, role)) throw new ForbiddenException();
    const [answered] = await this.database
      .getDb()
      .update(messages)
      .set({ reply, answeredAt: sql`now()` })
      .where(and(eq(messages.id, id), isNull(messages.answeredAt), gt(messages.createdAt, cutoff)))
      .returning({ id: messages.id });
    if (!answered) throw new NotFoundException();
    return { answered: true };
  }
}
