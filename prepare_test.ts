
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../apps/backend/src/app.module';
import { getConnectionToken } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import * as bcrypt from 'bcryptjs';
import { UserRole, UserStatus } from '@libs/database';

async function bootstrap() {
    const app = await NestFactory.createApplicationContext(AppModule);
    const connection = app.get<Connection>(getConnectionToken());

    console.log('Cleaning Matchmaking Data...');
    await connection.collection('matchqueues').deleteMany({});
    await connection.collection('matches').deleteMany({});

    console.log('Ensuring Test Users...');
    const users = [
        { username: 'admin', password: 'password', roles: [UserRole.ADMIN, UserRole.USER] },
        { username: 'nick', password: 'password', roles: [UserRole.USER] },
        { username: 'bot1', password: 'password', roles: [UserRole.USER] },
        { username: 'bot2', password: 'password', roles: [UserRole.USER] },
        { username: 'bot3', password: 'password', roles: [UserRole.USER] },
        { username: 'bot4', password: 'password', roles: [UserRole.USER] },
        { username: 'bot5', password: 'password', roles: [UserRole.USER] },
        { username: 'bot6', password: 'password', roles: [UserRole.USER] },
        { username: 'bot7', password: 'password', roles: [UserRole.USER] },
    ];

    for (const u of users) {
        const existing = await connection.collection('users').findOne({ username: u.username });
        if (!existing) {
            const hash = await bcrypt.hash(u.password, 10);
            await connection.collection('users').insertOne({
                username: u.username,
                password_hash: hash,
                roles: u.roles,
                status: UserStatus.ACTIVE,
                balance: 10000,
                points: 100,
                created_at: new Date(),
                updated_at: new Date(),
                profile_picture_url: ''
            });
            console.log(`Created user: ${u.username}`);
        } else {
            // Ensure balance
            await connection.collection('users').updateOne(
                { _id: existing._id },
                { $set: { balance: 10000 } }
            );
            console.log(`User exists: ${u.username}`);
        }
    }

    console.log('Done!');
    await app.close();
    process.exit(0);
}

bootstrap();
