import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { z } from 'zod';

export const fail = (status, message) => Object.assign(new Error(message), { status });
const credentials = z.object({ email: z.string().email().max(254).transform(v => v.toLowerCase()), password: z.string().min(8).max(72) });
export function authRoutes(router, db) {
    const session = user => ({ token: jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '8h', algorithm: 'HS256' }), user: { id: user.id, email: user.email, name: user.name } });
    router.post('/auth/register', async (req, res) => {
        const input = credentials.extend({ name: z.string().trim().min(1).max(100) }).parse(req.body);
        const user = await db.user.create({ data: { ...input, password: await bcrypt.hash(input.password, 12) } });
        res.status(201).json(session(user));
    });
    router.post('/auth/login', async (req, res) => {
        const input = credentials.parse(req.body);
        const user = await db.user.findUnique({ where: { email: input.email } });
        if (!user || !await bcrypt.compare(input.password, user.password)) throw fail(401, 'Invalid credentials');
        res.json(session(user));
    });
}
export function authenticate(req, res, next) {
    try {
        const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
        req.userId = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] }).sub;
        if (!req.userId) throw new Error();
        next();
    } catch { next(fail(401, 'Authentication required')); }
}
export const shopAccess = db => async (req, res, next) => {
    const shop = await db.shop.findFirst({ where: { id: req.params.shopId, ownerId: req.userId } });
    if (!shop) throw fail(404, 'Shop not found');
    req.shopId = shop.id;
    next();
};
