import { User } from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "@ceph/ui"

interface IProps {
  src?: string
  username?: string
  age?: number
  sex?: string
}

function UserInfo({ src, username, age, sex }: IProps) {
  return (
    <aside className="h-full w-35 min-w-30 bg-(--color-aside-bgColor) pt-10 text-foreground">
      <Avatar className="size-20">
        {src && <AvatarImage src={src} alt={username ?? "用户名"} />}
        <AvatarFallback>
          <User className="size-8" />
        </AvatarFallback>
      </Avatar>
      <div className="my-5 flex flex-col gap-5">
        <p className="text-4xl font-bold">{username ?? "用户名"}</p>
        <p className="text-base">
          {sex ?? "性别"} , {age ?? "18"} 岁
        </p>
      </div>
    </aside>
  )
}

export default UserInfo
