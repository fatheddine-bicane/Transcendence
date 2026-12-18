import { Module } from '@nestjs/common';
import { ProblemJsonService } from './problem-json.service.js';

@Module({
    providers: [ProblemJsonService],
    exports: [ProblemJsonService],
})
export class ProblemJsonModule {}
