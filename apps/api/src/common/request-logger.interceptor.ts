import {
  Injectable,
  Logger,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from "@nestjs/common";
import { tap } from "rxjs";
import { Observable } from "rxjs";

interface HttpRequest {
  method: string;
  url: string;
}

interface HttpResponse {
  statusCode: number;
}

@Injectable()
export class RequestLoggerInterceptor implements NestInterceptor {
  private readonly logger = new Logger("HTTP");

  public intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<unknown> {
    const request = context.switchToHttp().getRequest<HttpRequest>();
    const { method, url } = request;

    this.logger.log(`→ ${method} ${url}`);

    const start = Date.now();

    return next.handle().pipe(
      tap(() => {
        const response = context.switchToHttp().getResponse<HttpResponse>();
        const duration = Date.now() - start;
        this.logger.log(
          `← ${method} ${url} ${response.statusCode} ${duration}ms`,
        );
      }),
    );
  }
}
