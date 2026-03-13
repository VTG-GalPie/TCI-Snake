import random
import turtle


CELL_SIZE = 20
GRID_WIDTH = 30
GRID_HEIGHT = 30
MOVE_DELAY_MS = 110
OBSTACLE_CHANGE_INTERVAL = 1
OBSTACLE_SAFE_DISTANCE = 4
LETTER_SPACING = 2
LINE_SPACING = 2

WIDTH = CELL_SIZE * GRID_WIDTH
HEIGHT = CELL_SIZE * GRID_HEIGHT
LEFT_WALL = -(GRID_WIDTH // 2)
RIGHT_WALL = GRID_WIDTH // 2 - 1
BOTTOM_WALL = -(GRID_HEIGHT // 2)
TOP_WALL = GRID_HEIGHT // 2 - 1

LETTER_PATTERNS = {
    "A": ("010", "101", "111", "101", "101"),
    "C": ("111", "100", "100", "100", "111"),
    "D": ("110", "101", "101", "101", "110"),
    "E": ("111", "100", "110", "100", "111"),
    "F": ("111", "100", "110", "100", "100"),
    "G": ("111", "100", "101", "101", "111"),
    "H": ("101", "101", "111", "101", "101"),
    "I": ("111", "010", "010", "010", "111"),
    "L": ("100", "100", "100", "100", "111"),
    "M": ("101", "111", "111", "101", "101"),
    "N": ("101", "111", "111", "111", "101"),
    "O": ("111", "101", "101", "101", "111"),
    "R": ("110", "101", "110", "101", "101"),
    "P": ("110", "101", "110", "100", "100"),
    "S": ("111", "100", "111", "001", "111"),
    "T": ("111", "010", "010", "010", "010"),
    "U": ("101", "101", "101", "101", "111"),
    "V": ("101", "101", "101", "101", "010"),
    "Y": ("101", "101", "010", "010", "010"),
}
OBSTACLE_THEMES = [
    {"label": "T", "lines": ["T"], "scale": 3},
    {"label": "C", "lines": ["C"], "scale": 3},
    {"label": "I", "lines": ["I"], "scale": 3},
    {"label": "RAIL", "lines": ["RAIL"], "scale": 1},
    {"label": "ROAD", "lines": ["ROAD"], "scale": 1},
    {"label": "AIR", "lines": ["AIR"], "scale": 1},
    {"label": "CITY", "lines": ["CITY"], "scale": 1},
    {"label": "TRAVEL", "lines": ["TRAVEL"], "scale": 1},
    {"label": "HOTEL", "lines": ["HOTEL"], "scale": 1},
    {"label": "OTA", "lines": ["OTA"], "scale": 1},
    {"label": "SHIPPING", "lines": ["SHIPPING"], "scale": 1},
    {"label": "LOGISTICS", "lines": ["LOGISTICS"], "scale": 1},
    {"label": "POSTAL", "lines": ["POSTAL"], "scale": 1},
    {"label": "INFRA", "lines": ["INFRA"], "scale": 1},
    {"label": "REAL ESTATE", "lines": ["REAL", "ESTATE"], "scale": 1},
    {"label": "TOURISM", "lines": ["TOURISM"], "scale": 1},
]


class SnakeGame:
    def __init__(self) -> None:
        self.screen = turtle.Screen()
        self.screen.title("Snake")
        self.screen.bgcolor("#111111")
        self.screen.setup(width=WIDTH + 40, height=HEIGHT + 80)
        self.screen.tracer(0)

        self.border = turtle.Turtle(visible=False)
        self.border.penup()
        self.border.color("#666666")

        self.wall_pen = turtle.Turtle("square")
        self.wall_pen.penup()
        self.wall_pen.color("#3c6e71")
        self.wall_pen.hideturtle()

        self.obstacle_pen = turtle.Turtle("square")
        self.obstacle_pen.penup()
        self.obstacle_pen.color("#f4a261")
        self.obstacle_pen.hideturtle()

        self.writer = turtle.Turtle(visible=False)
        self.writer.penup()
        self.writer.color("white")

        self.snake_turtles = []
        self.food = turtle.Turtle("circle")
        self.food.penup()
        self.food.color("#ff5c5c")
        self.food.shapesize(0.9, 0.9)

        self.direction = "Right"
        self.next_direction = "Right"
        self.snake = []
        self.obstacles = set()
        self.current_obstacle_word = ""
        self.obstacle_word_index = 0
        self.score = 0
        self.game_over = False

        self._bind_keys()
        self.reset_game()

    def _bind_keys(self) -> None:
        self.screen.listen()
        self.screen.onkey(lambda: self.set_direction("Up"), "Up")
        self.screen.onkey(lambda: self.set_direction("Down"), "Down")
        self.screen.onkey(lambda: self.set_direction("Left"), "Left")
        self.screen.onkey(lambda: self.set_direction("Right"), "Right")
        self.screen.onkey(lambda: self.set_direction("Up"), "w")
        self.screen.onkey(lambda: self.set_direction("Down"), "s")
        self.screen.onkey(lambda: self.set_direction("Left"), "a")
        self.screen.onkey(lambda: self.set_direction("Right"), "d")
        self.screen.onkey(self.reset_game, "r")

    def set_direction(self, new_direction: str) -> None:
        opposite = {
            "Up": "Down",
            "Down": "Up",
            "Left": "Right",
            "Right": "Left",
        }
        if opposite[self.direction] != new_direction:
            self.next_direction = new_direction

    def reset_game(self) -> None:
        for segment in self.snake_turtles:
            segment.hideturtle()
            segment.clear()

        self.snake_turtles = []
        self.snake = [(0, 0), (-1, 0), (-2, 0)]
        self.direction = "Right"
        self.next_direction = "Right"
        self.obstacles = set()
        self.current_obstacle_word = ""
        self.obstacle_word_index = 0
        self.score = 0
        self.game_over = False

        self._draw_border()
        self._draw_walls()
        self._update_obstacles(force=True)
        self._place_food()
        self._sync_snake_turtles()
        self._draw_score()
        self.screen.update()
        self.screen.ontimer(self.game_loop, MOVE_DELAY_MS)

    def _draw_border(self) -> None:
        left = -WIDTH // 2
        right = WIDTH // 2
        top = HEIGHT // 2
        bottom = -HEIGHT // 2

        self.border.clear()
        self.border.goto(left, bottom)
        self.border.pendown()
        for x, y in ((left, top), (right, top), (right, bottom), (left, bottom)):
            self.border.goto(x, y)
        self.border.penup()

    def _draw_walls(self) -> None:
        self.wall_pen.clearstamps()
        self.wall_pen.showturtle()

        for x in range(LEFT_WALL, RIGHT_WALL + 1):
            for y in (BOTTOM_WALL, TOP_WALL):
                self.wall_pen.goto(x * CELL_SIZE, y * CELL_SIZE)
                self.wall_pen.stamp()

        for y in range(BOTTOM_WALL + 1, TOP_WALL):
            for x in (LEFT_WALL, RIGHT_WALL):
                self.wall_pen.goto(x * CELL_SIZE, y * CELL_SIZE)
                self.wall_pen.stamp()

        self.wall_pen.hideturtle()

    def _scale_cells(self, cells: set[tuple[int, int]], scale: int) -> set[tuple[int, int]]:
        scaled_cells = set()
        for x, y in cells:
            for dx in range(scale):
                for dy in range(scale):
                    scaled_cells.add((x * scale + dx, y * scale + dy))
        return scaled_cells

    def _text_to_cells(self, lines: list[str], scale: int) -> set[tuple[int, int]]:
        cells = set()
        total_rows = len(lines) * 5 + (len(lines) - 1) * LINE_SPACING

        for line_index, line in enumerate(lines):
            cursor_x = 0
            base_y = total_rows - 1 - line_index * (5 + LINE_SPACING)

            for letter in line:
                pattern = LETTER_PATTERNS[letter]
                for row_index, row in enumerate(pattern):
                    for col_index, filled in enumerate(row):
                        if filled == "1":
                            cells.add((cursor_x + col_index, base_y - row_index))
                cursor_x += len(pattern[0]) + LETTER_SPACING

        return self._scale_cells(cells, scale)

    def _obstacle_candidates(self, theme: dict[str, object]) -> list[set[tuple[int, int]]]:
        lines = theme["lines"]
        scale = theme["scale"]
        template = self._text_to_cells(lines, scale)
        width = max(x for x, _ in template) + 1
        height = max(y for _, y in template) + 1
        min_x = LEFT_WALL + 2
        max_x = RIGHT_WALL - width - 1
        min_y = BOTTOM_WALL + 2
        max_y = TOP_WALL - height - 1

        if min_x > max_x or min_y > max_y:
            return []

        center_x = -(width // 2)
        center_y = -(height // 2)
        anchor_options = [
            (center_x, center_y),
            (min_x, center_y),
            (max_x, center_y),
            (center_x, min_y),
            (center_x, max_y),
            (min_x, min_y),
            (min_x, max_y),
            (max_x, min_y),
            (max_x, max_y),
        ]

        candidates = []
        seen = set()
        for offset_x, offset_y in anchor_options:
            shifted = frozenset((x + offset_x, y + offset_y) for x, y in template)
            if shifted in seen:
                continue
            seen.add(shifted)
            candidates.append(set(shifted))
        return candidates

    def _is_safe_obstacle_layout(self, layout: set[tuple[int, int]]) -> bool:
        occupied = set(self.snake)
        food_position = (
            int(self.food.xcor() / CELL_SIZE),
            int(self.food.ycor() / CELL_SIZE),
        )

        if food_position in layout:
            return False

        for cell in layout:
            if cell in occupied:
                return False

            for segment in occupied:
                if abs(cell[0] - segment[0]) + abs(cell[1] - segment[1]) < OBSTACLE_SAFE_DISTANCE:
                    return False

        return True

    def _draw_obstacles(self) -> None:
        self.obstacle_pen.clearstamps()
        self.obstacle_pen.showturtle()

        for x, y in sorted(self.obstacles):
            self.obstacle_pen.goto(x * CELL_SIZE, y * CELL_SIZE)
            self.obstacle_pen.stamp()

        self.obstacle_pen.hideturtle()

    def _update_obstacles(self, force: bool = False) -> None:
        if not force and self.score % OBSTACLE_CHANGE_INTERVAL != 0:
            return

        word_count = len(OBSTACLE_THEMES)
        start_index = self.obstacle_word_index if force else self.obstacle_word_index + 1

        for step in range(word_count):
            word_index = (start_index + step) % word_count
            theme = OBSTACLE_THEMES[word_index]
            candidates = self._obstacle_candidates(theme)
            random.shuffle(candidates)

            for candidate in candidates:
                if self._is_safe_obstacle_layout(candidate):
                    self.obstacles = candidate
                    self.current_obstacle_word = str(theme["label"])
                    self.obstacle_word_index = word_index
                    self._draw_obstacles()
                    return

        self.obstacles = set()
        self.current_obstacle_word = ""
        self._draw_obstacles()

    def _draw_score(self) -> None:
        self.writer.clear()
        self.writer.goto(0, HEIGHT // 2 + 15)
        theme = self.current_obstacle_word or "NONE"
        message = (
            f"Score: {self.score}    Theme: {theme}"
            "    Move: arrows or WASD    Restart: R"
        )
        self.writer.write(message, align="center", font=("Arial", 14, "normal"))

        if self.game_over:
            self.writer.goto(0, 0)
            self.writer.write(
                "Game Over - Press R to play again",
                align="center",
                font=("Arial", 18, "bold"),
            )

    def _place_food(self) -> None:
        while True:
            x = random.randint(LEFT_WALL + 1, RIGHT_WALL - 1)
            y = random.randint(BOTTOM_WALL + 1, TOP_WALL - 1)
            if (x, y) not in self.snake and (x, y) not in self.obstacles:
                self.food.goto(x * CELL_SIZE, y * CELL_SIZE)
                return

    def _sync_snake_turtles(self) -> None:
        while len(self.snake_turtles) < len(self.snake):
            segment = turtle.Turtle("square")
            segment.penup()
            segment.color("#65d46e")
            self.snake_turtles.append(segment)

        for index, (segment, position) in enumerate(zip(self.snake_turtles, self.snake)):
            x, y = position
            segment.goto(x * CELL_SIZE, y * CELL_SIZE)
            segment.color("#a8f0af" if index == 0 else "#65d46e")
            segment.showturtle()

        for segment in self.snake_turtles[len(self.snake) :]:
            segment.hideturtle()

    def _next_head(self) -> tuple[int, int]:
        x, y = self.snake[0]
        offsets = {
            "Up": (0, 1),
            "Down": (0, -1),
            "Left": (-1, 0),
            "Right": (1, 0),
        }
        dx, dy = offsets[self.direction]
        return x + dx, y + dy

    def _hit_wall(self, position: tuple[int, int]) -> bool:
        x, y = position
        return (
            x <= LEFT_WALL
            or x >= RIGHT_WALL
            or y <= BOTTOM_WALL
            or y >= TOP_WALL
        )

    def game_loop(self) -> None:
        if self.game_over:
            self.screen.update()
            return

        self.direction = self.next_direction
        new_head = self._next_head()

        growing = new_head == (
            int(self.food.xcor() / CELL_SIZE),
            int(self.food.ycor() / CELL_SIZE),
        )
        body_to_check = self.snake if growing else self.snake[:-1]

        if self._hit_wall(new_head) or new_head in body_to_check or new_head in self.obstacles:
            self.game_over = True
            self._draw_score()
            self.screen.update()
            return

        self.snake.insert(0, new_head)

        if growing:
            self.score += 1
            self._update_obstacles()
            self._place_food()
        else:
            self.snake.pop()

        self._sync_snake_turtles()
        self._draw_score()
        self.screen.update()
        self.screen.ontimer(self.game_loop, MOVE_DELAY_MS)

    def run(self) -> None:
        self.screen.mainloop()


if __name__ == "__main__":
    SnakeGame().run()
